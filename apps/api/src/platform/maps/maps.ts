import type { GeocodeResult, MapConfig } from "@fleettrust/types";
import { type DynamicModule, Logger, Module } from "@nestjs/common";

import type { ApiEnv } from "../../config/env.js";

/**
 * Map vendor port (OQ-13: tiles, geocoding; routing arrives with Prompt 13). Search itself never
 * calls the vendor: it runs on PostGIS. Clients geocode a place name, then search near it.
 */
export interface MapProvider {
  readonly name: string;
  geocode(query: string, options: { limit: number; country?: string }): Promise<GeocodeResult[]>;
  clientConfig(): MapConfig;
  /** Credit to show next to place results from this source (licence terms), or null. */
  readonly placesAttribution: string | null;
}

export const MAP_PROVIDER = Symbol("MAP_PROVIDER");

/** A few well-known places, enough for development and tests. Not for production. */
const GAZETTEER: readonly GeocodeResult[] = [
  {
    label: "Cape Town, South Africa",
    location: { lng: 18.4241, lat: -33.9249 },
    countryCode: "ZA",
  },
  {
    label: "Johannesburg, South Africa",
    location: { lng: 28.0473, lat: -26.2041 },
    countryCode: "ZA",
  },
  { label: "Durban, South Africa", location: { lng: 31.0218, lat: -29.8587 }, countryCode: "ZA" },
  { label: "Nairobi, Kenya", location: { lng: 36.8219, lat: -1.2921 }, countryCode: "KE" },
  { label: "Lagos, Nigeria", location: { lng: 3.3792, lat: 6.5244 }, countryCode: "NG" },
  { label: "London, United Kingdom", location: { lng: -0.1276, lat: 51.5072 }, countryCode: "GB" },
  {
    label: "Manchester, United Kingdom",
    location: { lng: -2.2426, lat: 53.4808 },
    countryCode: "GB",
  },
  { label: "Berlin, Germany", location: { lng: 13.405, lat: 52.52 }, countryCode: "DE" },
  { label: "Rotterdam, Netherlands", location: { lng: 4.4777, lat: 51.9244 }, countryCode: "NL" },
  { label: "New York, United States", location: { lng: -74.006, lat: 40.7128 }, countryCode: "US" },
  { label: "Chicago, United States", location: { lng: -87.6298, lat: 41.8781 }, countryCode: "US" },
  { label: "São Paulo, Brazil", location: { lng: -46.6333, lat: -23.5505 }, countryCode: "BR" },
  { label: "Sydney, Australia", location: { lng: 151.2093, lat: -33.8688 }, countryCode: "AU" },
  { label: "Auckland, New Zealand", location: { lng: 174.7633, lat: -36.8485 }, countryCode: "NZ" },
];

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export class StubMapProvider implements MapProvider {
  readonly name = "stub";
  readonly placesAttribution = null;

  constructor(
    private readonly tiles: { tileUrl: string | null; attribution: string | null } = {
      tileUrl: null,
      attribution: null,
    },
  ) {}

  geocode(query: string, options: { limit: number; country?: string }): Promise<GeocodeResult[]> {
    const q = fold(query.trim());
    const matches = GAZETTEER.filter(
      (place) =>
        (!options.country || place.countryCode === options.country) &&
        fold(place.label).includes(q),
    );
    return Promise.resolve(matches.slice(0, options.limit));
  }

  clientConfig(): MapConfig {
    return { provider: this.name, ...this.tiles };
  }
}

interface PhotonFeature {
  geometry?: { type?: string; coordinates?: [number, number] };
  properties?: {
    name?: string;
    city?: string;
    district?: string;
    state?: string;
    country?: string;
    countrycode?: string;
  };
}

const PHOTON_TIMEOUT_MS = 3_000;
const PHOTON_CACHE_SIZE = 500;
const PHOTON_CACHE_MS = 24 * 60 * 60 * 1000;

/**
 * Worldwide place lookup with Photon (OpenStreetMap data, https://photon.komoot.io). Only the
 * API calls it, so visitors' addresses never reach it; it receives the typed text only. Places
 * only (osm_tag=place: cities, towns, suburbs…), English names where known. Results are cached
 * for a day to stay within fair use; failures and timeouts return no places instead of an error.
 * The data is ODbL: clients show "© OpenStreetMap contributors" next to the results.
 */
export class PhotonMapProvider implements MapProvider {
  readonly name = "photon";
  readonly placesAttribution = "© OpenStreetMap contributors";
  private readonly logger = new Logger("Maps");
  private readonly cache = new Map<string, { at: number; results: GeocodeResult[] }>();

  constructor(
    private readonly baseUrl: string,
    private readonly tiles: { tileUrl: string | null; attribution: string | null },
    private readonly fetcher: typeof fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {}

  async geocode(
    query: string,
    options: { limit: number; country?: string },
  ): Promise<GeocodeResult[]> {
    const text = query.trim();
    const key = `${fold(text)}|${String(options.limit)}|${options.country ?? ""}`;
    const hit = this.cache.get(key);
    if (hit && this.now() - hit.at < PHOTON_CACHE_MS) {
      // Most recently used last, so eviction drops the oldest.
      this.cache.delete(key);
      this.cache.set(key, hit);
      return hit.results;
    }

    const url = new URL("/api/", this.baseUrl);
    url.searchParams.set("q", text);
    // Ask for more when filtering by country afterwards.
    url.searchParams.set("limit", String(options.country ? options.limit * 3 : options.limit));
    url.searchParams.set("lang", "en");
    url.searchParams.set("osm_tag", "place");
    let features: PhotonFeature[];
    try {
      const response = await this.fetcher(url, {
        headers: { Accept: "application/json", "User-Agent": "FleetTrust-API" },
        signal: AbortSignal.timeout(PHOTON_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`status ${String(response.status)}`);
      features = ((await response.json()) as { features?: PhotonFeature[] }).features ?? [];
    } catch (error) {
      this.logger.warn(
        `photon lookup failed: ${error instanceof Error ? error.message : "unknown"}`,
      );
      return [];
    }

    const seen = new Set<string>();
    const results: GeocodeResult[] = [];
    for (const feature of features) {
      const [lng, lat] = feature.geometry?.coordinates ?? [];
      const p = feature.properties ?? {};
      if (typeof lng !== "number" || typeof lat !== "number" || !p.name) continue;
      const countryCode = p.countrycode ? p.countrycode.toUpperCase() : null;
      if (options.country && countryCode !== options.country) continue;
      const parts: string[] = [];
      for (const part of [p.name, p.city ?? p.district, p.state, p.country]) {
        if (part && !parts.includes(part)) parts.push(part);
      }
      const label = parts.join(", ");
      if (seen.has(label.toLowerCase())) continue;
      seen.add(label.toLowerCase());
      results.push({ label, location: { lng, lat }, countryCode });
      if (results.length >= options.limit) break;
    }

    this.cache.set(key, { at: this.now(), results });
    if (this.cache.size > PHOTON_CACHE_SIZE) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    return results;
  }

  clientConfig(): MapConfig {
    return { provider: this.name, ...this.tiles };
  }
}

@Module({})
export class MapsModule {
  static forRoot(env: ApiEnv): DynamicModule {
    return {
      module: MapsModule,
      global: true,
      providers: [
        {
          provide: MAP_PROVIDER,
          useValue:
            env.MAP_PROVIDER === "photon"
              ? new PhotonMapProvider(env.PHOTON_URL, {
                  tileUrl: env.MAP_TILE_URL ?? null,
                  attribution: env.MAP_ATTRIBUTION ?? null,
                })
              : new StubMapProvider({
                  tileUrl: env.MAP_TILE_URL ?? null,
                  attribution: env.MAP_ATTRIBUTION ?? null,
                }),
        },
      ],
      exports: [MAP_PROVIDER],
    };
  }
}

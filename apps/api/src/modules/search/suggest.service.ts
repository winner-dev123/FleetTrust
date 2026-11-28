import { type Database, suggestPlaces, suggestServices } from "@fleettrust/db";
import {
  type GeocodeResult,
  type PlaceSuggestions,
  PROVIDER_CATEGORIES,
  type ProviderCategory,
  type ServiceSuggestions,
  type SuggestQuery,
} from "@fleettrust/types";
import { Inject, Injectable } from "@nestjs/common";

import { DATABASE, type DatabaseProvider } from "../../database/database.module.js";
import { MAP_PROVIDER, type MapProvider } from "../../platform/maps/index.js";

const isCategory = (value: string): value is ProviderCategory =>
  (PROVIDER_CATEGORIES as readonly string[]).includes(value);

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

/** "Woodstock" + "ZA" → "Woodstock, South Africa". */
function placeLabel(locality: string, countryCode: string | null): string {
  if (!countryCode) return locality;
  let country = countryCode;
  try {
    country = regionNames.of(countryCode) ?? countryCode;
  } catch {
    // Unknown code: keep it as is.
  }
  return `${locality}, ${country}`;
}

/**
 * Type-ahead suggestions for the search boxes. Services and providers come from published
 * catalogs; places from where published providers are (rounded locations) followed by the map
 * adapter's places. Nothing here is personal, so visitors may use it.
 */
@Injectable()
export class SuggestService {
  constructor(
    @Inject(DATABASE) private readonly database: DatabaseProvider,
    @Inject(MAP_PROVIDER) private readonly maps: MapProvider,
  ) {}

  private get db(): Database {
    if (this.database === null) throw new Error("DATABASE_URL is not configured");
    return this.database.db;
  }

  async services(query: SuggestQuery): Promise<ServiceSuggestions> {
    const rows = await suggestServices(this.db, query.q, query.limit);
    return {
      services: rows.services.flatMap((s) =>
        isCategory(s.category) ? [{ name: s.name, category: s.category }] : [],
      ),
      providers: rows.providers,
    };
  }

  async places(query: SuggestQuery): Promise<PlaceSuggestions> {
    const [local, mapped] = await Promise.all([
      suggestPlaces(this.db, query.q, query.limit, query.country),
      this.maps.geocode(query.q, {
        limit: query.limit,
        ...(query.country ? { country: query.country } : {}),
      }),
    ]);
    const seen = new Set<string>();
    const results: GeocodeResult[] = [];
    for (const place of [
      ...local.map((p) => ({
        label: placeLabel(p.locality, p.countryCode),
        location: { lng: p.lng, lat: p.lat },
        countryCode: p.countryCode,
      })),
      ...mapped,
    ]) {
      const key = place.label.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      results.push(place);
    }
    return {
      places: results.slice(0, query.limit),
      // Credit the map source only when one of its places is shown.
      attribution: results.slice(0, query.limit).some((r) => mapped.includes(r))
        ? this.maps.placesAttribution
        : null,
    };
  }
}

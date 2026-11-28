import { sql } from "drizzle-orm";

import type { Executor } from "./database.js";
import { queryRows } from "./search.js";

/**
 * Type-ahead suggestions for the search boxes (services and places). Like search, they read
 * only published data of active organizations, and places use the rounded visitor locations
 * (OQ-11), so the results are safe to show to anyone.
 */

/** `%` and `_` are wildcards in LIKE: match them literally. */
function likeEscape(text: string): string {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export interface ServiceSuggestionRows {
  services: { name: string; category: string }[];
  providers: { name: string; slug: string; locality: string | null }[];
}

export async function suggestServices(
  executor: Executor,
  text: string,
  limit: number,
): Promise<ServiceSuggestionRows> {
  const contains = `%${likeEscape(text)}%`;
  const prefix = `${likeEscape(text)}%`;

  // Service names from published catalogs; prefix matches first, then the most offered.
  const services = await queryRows<{ name: string; category: string }>(
    executor,
    sql`
      SELECT name, category FROM (
        SELECT
          min(o->>'name') AS name,
          min(o->>'category') AS category,
          count(*) AS offered,
          bool_or(o->>'name' ILIKE ${prefix}) AS starts
        FROM provider_profiles p
        JOIN organizations org ON org.id = p.organization_id AND org.status = 'active'
        CROSS JOIN LATERAL jsonb_array_elements(
          COALESCE(p.published_snapshot->'offerings', '[]'::jsonb)
        ) AS o
        WHERE p.status = 'published' AND o->>'name' ILIKE ${contains}
        GROUP BY lower(o->>'name')
      ) s
      ORDER BY starts DESC, offered DESC, name ASC
      LIMIT ${limit}::int`,
  );

  // Providers by trading name: one row per provider (its first branch locality alphabetically).
  const providers = await queryRows<{ name: string; slug: string; locality: string | null }>(
    executor,
    sql`
      SELECT name, slug, locality FROM (
        SELECT DISTINCT ON (e.slug) e.trading_name AS name, e.slug, e.locality,
          (e.trading_name ILIKE ${prefix}) AS starts
        FROM provider_search_entries e
        JOIN organizations org ON org.id = e.organization_id AND org.status = 'active'
        WHERE e.trading_name ILIKE ${contains}
        ORDER BY e.slug, e.locality NULLS LAST
      ) d
      ORDER BY starts DESC, name ASC
      LIMIT ${limit}::int`,
  );

  return {
    services: services.map((r) => ({ name: r.name, category: r.category })),
    providers: providers.map((r) => ({
      name: r.name,
      slug: r.slug,
      locality: r.locality ?? null,
    })),
  };
}

export interface PlaceSuggestionRow {
  locality: string;
  countryCode: string | null;
  lng: number;
  lat: number;
}

/** Localities where published providers have branches, centred on their rounded locations. */
export async function suggestPlaces(
  executor: Executor,
  text: string,
  limit: number,
  country?: string,
): Promise<PlaceSuggestionRow[]> {
  const contains = `%${likeEscape(text)}%`;
  const prefix = `${likeEscape(text)}%`;
  const rows = await queryRows<Record<string, unknown>>(
    executor,
    sql`
      SELECT
        min(e.locality) AS locality,
        e.country_code,
        ST_X(ST_Centroid(ST_Collect(e.approx_location::geometry))) AS lng,
        ST_Y(ST_Centroid(ST_Collect(e.approx_location::geometry))) AS lat,
        bool_or(e.locality ILIKE ${prefix}) AS starts,
        count(*) AS branches
      FROM provider_search_entries e
      JOIN organizations org ON org.id = e.organization_id AND org.status = 'active'
      WHERE e.locality ILIKE ${contains}
        ${country ? sql`AND e.country_code = ${country}` : sql``}
      GROUP BY lower(e.locality), e.country_code
      ORDER BY starts DESC, branches DESC, locality ASC
      LIMIT ${limit}::int`,
  );
  return rows.map((r) => ({
    locality: String(r["locality"]),
    countryCode: (r["country_code"] as string | null) ?? null,
    lng: Number(r["lng"]),
    lat: Number(r["lat"]),
  }));
}

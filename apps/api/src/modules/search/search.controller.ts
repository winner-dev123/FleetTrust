import {
  geocodeQuerySchema,
  type GeocodeResult,
  type MapConfig,
  type ProviderSearchPage,
  routeSearchRequestSchema,
  type RouteSearchResponse,
  searchProvidersQuerySchema,
  type PlaceSuggestions,
  type ServiceSuggestions,
  suggestQuerySchema,
} from "@fleettrust/types";
import { Body, Controller, Get, HttpCode, Inject, Post, Query } from "@nestjs/common";

import { MAP_PROVIDER, type MapProvider } from "../../platform/maps/index.js";
import { RateLimit } from "../../platform/rate-limit/index.js";
import { parseBody } from "../../platform/validation.js";
import { Public } from "../identity/index.js";
import { RouteSearchService } from "./route-search.service.js";
import { SearchService } from "./search.service.js";
import { SuggestService } from "./suggest.service.js";

/**
 * Provider search. Visitors get approximate locations and distances (OQ-11); signed-in users
 * (`/full`) get exact ones. Query strings are never logged (the request logger drops them), so
 * searchers' locations aren't kept (SRS AB-04).
 */
@Controller("v1/search/providers")
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get()
  @Public()
  @RateLimit({ name: "search-visitor", limit: 60, windowSeconds: 60, by: "ip" })
  visitor(@Query() query: unknown): Promise<ProviderSearchPage> {
    return this.search.search(parseBody(searchProvidersQuerySchema, query), false);
  }

  @Get("full")
  @RateLimit({ name: "search", limit: 120, windowSeconds: 60, by: "user" })
  full(@Query() query: unknown): Promise<ProviderSearchPage> {
    return this.search.search(parseBody(searchProvidersQuerySchema, query), true);
  }
}

/**
 * Type-ahead suggestions for the search boxes: services and providers, and places. Public data
 * only. The higher limit allows for typing; clients wait for a pause before asking.
 */
@Controller("v1/search/suggest")
export class SuggestController {
  constructor(private readonly suggest: SuggestService) {}

  @Get("services")
  @Public()
  @RateLimit({ name: "suggest", limit: 120, windowSeconds: 60, by: "ip" })
  services(@Query() query: unknown): Promise<ServiceSuggestions> {
    return this.suggest.services(parseBody(suggestQuerySchema, query));
  }

  @Get("places")
  @Public()
  @RateLimit({ name: "suggest", limit: 120, windowSeconds: 60, by: "ip" })
  places(@Query() query: unknown): Promise<PlaceSuggestions> {
    return this.suggest.places(parseBody(suggestQuerySchema, query));
  }
}

/**
 * Route-aware discovery (SRS J8). Signed in only. Coordinates travel in the body, so they never
 * appear in URLs or access logs. Degrades to point search when routing is unavailable.
 */
@Controller("v1/search/route")
export class RouteSearchController {
  constructor(private readonly routes: RouteSearchService) {}

  @Post()
  @HttpCode(200)
  @RateLimit({ name: "route-search", limit: 30, windowSeconds: 60, by: "user" })
  search(@Body() body: unknown): Promise<RouteSearchResponse> {
    return this.routes.searchRoute(parseBody(routeSearchRequestSchema, body));
  }
}

/** Map vendor adapter (OQ-13): place-name lookup and client tile configuration. */
@Controller("v1/geo")
export class GeoController {
  constructor(@Inject(MAP_PROVIDER) private readonly maps: MapProvider) {}

  @Get("geocode")
  @Public()
  @RateLimit({ name: "geocode", limit: 30, windowSeconds: 60, by: "ip" })
  geocode(@Query() query: unknown): Promise<GeocodeResult[]> {
    const { q, limit, country } = parseBody(geocodeQuerySchema, query);
    return this.maps.geocode(q, { limit, ...(country ? { country } : {}) });
  }

  @Get("map-config")
  @Public()
  mapConfig(): MapConfig {
    return this.maps.clientConfig();
  }
}

"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import {
  CATEGORY_LABELS,
  type GeocodeResult,
  type MapConfig,
  openingStatusLabel,
  PROVIDER_CATEGORIES,
  type ProviderCategory,
  type ProviderSearchResult,
  verificationLabel,
  localizeFixed,
} from "@fleettrust/types";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type SubmitEvent, useEffect, useState } from "react";

import { Button } from "@/components/button";
import { Checkbox, SelectField, TextField } from "@/components/field";
import { EmptyState, ErrorNotice, Loading } from "@/components/feedback";
import { ProviderMap } from "@/components/provider-map";
import { errorMessage } from "@fleettrust/sdk";
import { formatDistance } from "@fleettrust/types";
import {
  parseSearchState,
  RADIUS_OPTIONS,
  type SearchState,
  searchStateToParams,
  toApiQuery,
} from "@/lib/search-query";
import { useSession } from "@/lib/session";
import { Icon } from "@/components/icon";
import { CATEGORY_ICONS } from "@/lib/category-icons";

import serviceFuelPhoto from "../../../../public/images/service-fuel.webp";
import serviceMobilePhoto from "../../../../public/images/service-mobile.webp";
import serviceTowingPhoto from "../../../../public/images/service-towing.webp";
import serviceTyresPhoto from "../../../../public/images/service-tyres.webp";
import serviceWorkshopPhoto from "../../../../public/images/service-workshop.webp";
import uiModule from "../public.module.css";
import { SiteIcon } from "../site-icons";
import stylesModule from "./search.module.css";
import { ServiceVideos } from "./service-videos";
import { moduleClasses } from "../module-classes";

const ui = moduleClasses(uiModule);
const styles = moduleClasses(stylesModule);

type Results =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; error: unknown }
  | {
      status: "ready";
      items: ProviderSearchResult[];
      nextCursor: string | null;
      disclaimer: string;
      loadingMore: boolean;
    };

/**
 * Tile photo per category for results without a logo. It illustrates the kind of service only
 * (decorative, empty alt text); it is never presented as the provider's own photo.
 */
const CATEGORY_PHOTOS: Partial<Record<ProviderCategory, StaticImageData>> = {
  workshop: serviceWorkshopPhoto,
  towing: serviceTowingPhoto,
  tyres: serviceTyresPhoto,
  fuel_station: serviceFuelPhoto,
  mobile_mechanic: serviceMobilePhoto,
};

function ResultCard({
  result,
  number,
  selected,
}: {
  result: ProviderSearchResult;
  number: number;
  selected: boolean;
}) {
  const firstCategory = result.categories[0];
  const photo = firstCategory ? CATEGORY_PHOTOS[firstCategory] : undefined;
  const businessVerified = result.verification.some(
    (badge) => badge.badgeType === "business" && badge.status === "verified",
  );
  return (
    <article
      className={styles("result")}
      id={`result-${result.branchId}`}
      data-selected={selected ? "true" : undefined}
    >
      <span className={styles("tile")} aria-hidden="true">
        {result.logoUrl ? (
          // Provider logos are served from signed storage URLs, not Next image optimisation.
          // eslint-disable-next-line @next/next/no-img-element
          <img className={styles("logo")} src={result.logoUrl} alt="" />
        ) : photo ? (
          <Image src={photo} alt="" fill sizes="180px" className={ui("photo")} />
        ) : (
          <Icon name={firstCategory ? CATEGORY_ICONS[firstCategory] : "car"} size={36} />
        )}
      </span>
      <div className={styles("resultBody")}>
        <h3 className={styles("resultName")}>
          <span className={styles("number")}>{number}. </span>
          <Link href={`/providers/${result.slug}`}>{result.tradingName}</Link>
          {businessVerified ? (
            <span className={styles("verifiedMark")} aria-hidden="true">
              <Icon name="shield" size={18} />
            </span>
          ) : null}
        </h3>
        <p className={styles("meta")}>
          {[
            result.categories.map((category) => CATEGORY_LABELS[category]).join(", "),
            [result.branchName, result.locality].filter(Boolean).join(", "),
            fill(
              result.location.approximate
                ? copy.web.search.distanceApproximate
                : copy.web.search.distance,
              { distance: formatDistance(result.distanceKm * 1000) },
            ),
          ]
            .filter(Boolean)
            .join(" • ")}
        </p>
        <ul className={styles("badges")} aria-label={copy.web.search.verification}>
          {result.verification.map((badge) => (
            <li
              key={badge.badgeType}
              className={`${ui("pill")} ${badge.status === "verified" ? ui("pillVerified") : ""}`}
            >
              {verificationLabel(badge.badgeType, badge.status)}
            </li>
          ))}
        </ul>
        {result.priceHighlights.length > 0 ? (
          <ul className={styles("prices")}>
            {result.priceHighlights.map((price) => (
              <li key={price.name}>
                <SiteIcon name="tag" size={16} />
                {fill(copy.web.search.priceLine, { name: price.name, price: price.label })}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className={styles("side")}>
        <p className={styles("open")} data-open={result.hours.isOpen ? "true" : undefined}>
          {openingStatusLabel(result.hours)}
        </p>
        {result.coversSearchLocation ? (
          <p className={styles("travels")}>{copy.web.search.travelsToYou}</p>
        ) : null}
        <Link
          className={styles("view")}
          href={`/providers/${result.slug}`}
          tabIndex={-1}
          aria-hidden="true"
        >
          {copy.web.search.viewProfile} <Icon name="arrow" size={16} />
        </Link>
      </div>
    </article>
  );
}

/**
 * Provider search, after the search mockup: title, a search bar and a row of filters, then the
 * numbered results on the left and the map on the right. The list is the primary view; the map
 * repeats it and opens on request.
 */
export function SearchView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { api, status: sessionStatus } = useSession();
  const state = parseSearchState(new URLSearchParams(params.toString()));

  const [draft, setDraft] = useState<SearchState>(state);
  const [chooseHint, setChooseHint] = useState(false);
  const [places, setPlaces] = useState<GeocodeResult[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [results, setResults] = useState<Results>(() =>
    toApiQuery(state) ? { status: "loading" } : { status: "idle" },
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [mapConfig, setMapConfig] = useState<MapConfig | null>(null);
  const [locating, setLocating] = useState(false);

  const queryKey = params.toString();
  const signedIn = sessionStatus === "signed-in";

  useEffect(() => {
    const query = toApiQuery(parseSearchState(new URLSearchParams(queryKey)));
    if (!query || sessionStatus === "loading") return;
    let active = true;
    api.searchProviders(query, { signedIn: sessionStatus === "signed-in" }).then(
      (page) => {
        if (active) {
          setResults({
            status: "ready",
            items: page.results,
            nextCursor: page.nextCursor,
            disclaimer: page.priceDisclaimer,
            loadingMore: false,
          });
        }
      },
      (error: unknown) => {
        if (active) setResults({ status: "error", error });
      },
    );
    return () => {
      active = false;
    };
  }, [api, queryKey, sessionStatus]);

  // A place name without coordinates (from the home page form): geocode it once.
  useEffect(() => {
    const current = parseSearchState(new URLSearchParams(queryKey));
    const where = current.where.trim();
    if (current.lat !== null || where.length < 2) return;
    let active = true;
    api.geocode(where).then(
      (found) => {
        if (!active) return;
        const [first] = found;
        if (!first) {
          setFormError(fill(copy.web.search.placeNotFound, { place: where }));
          return;
        }
        setPlaces(found.slice(1));
        const next = {
          ...current,
          where: first.label,
          lat: first.location.lat,
          lng: first.location.lng,
        };
        setDraft(next);
        router.replace(`${pathname}?${searchStateToParams(next).toString()}`, { scroll: false });
      },
      (error: unknown) => {
        if (active) setFormError(errorMessage(error));
      },
    );
    return () => {
      active = false;
    };
  }, [api, pathname, queryKey, router]);

  useEffect(() => {
    if (state.view !== "map" || mapConfig) return;
    api.mapConfig().then(setMapConfig, () => {
      setMapConfig({ provider: "none", tileUrl: null, attribution: null });
    });
  }, [api, state.view, mapConfig]);

  const navigate = (next: SearchState) => {
    setDraft(next);
    setResults(toApiQuery(next) ? { status: "loading" } : { status: "idle" });
    router.push(`${pathname}?${searchStateToParams(next).toString()}`, { scroll: false });
  };

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setPlaces([]);
    const where = draft.where.trim();
    if (where === state.where && draft.lat !== null) {
      navigate(draft);
      return;
    }
    if (where.length < 2) {
      setFormError(copy.web.search.whereMissing);
      return;
    }
    try {
      const found = await api.geocode(where);
      const [first] = found;
      if (!first) {
        setFormError(fill(copy.web.search.placeNotFound, { place: where }));
        return;
      }
      setPlaces(found.slice(1));
      navigate({ ...draft, where: first.label, lat: first.location.lat, lng: first.location.lng });
    } catch (error) {
      setFormError(errorMessage(error));
    }
  }

  function useMyLocation() {
    if (!("geolocation" in navigator)) {
      setFormError(copy.web.search.browserCannot);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        navigate({
          ...draft,
          where: copy.web.search.yourLocation,
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      () => {
        setLocating(false);
        setFormError(copy.web.search.notShared);
      },
      { maximumAge: 300_000, timeout: 15_000 },
    );
  }

  async function loadMore() {
    if (results.status !== "ready" || !results.nextCursor) return;
    const query = toApiQuery(state, results.nextCursor);
    if (!query) return;
    setResults({ ...results, loadingMore: true });
    try {
      const page = await api.searchProviders(query, { signedIn });
      setResults({
        ...results,
        items: [...results.items, ...page.results],
        nextCursor: page.nextCursor,
        loadingMore: false,
      });
    } catch (error) {
      setResults({ status: "error", error });
    }
  }

  const resultCount = results.status === "ready" ? results.items.length : 0;
  const showMap = state.view === "map" && state.lat !== null && state.lng !== null;
  const hasResults = results.status === "ready" && results.items.length > 0;

  // Filters apply at once, as soon as a place has been chosen.
  const applyFilter = (next: SearchState) => {
    if (state.lat !== null) navigate(next);
    else setDraft(next);
  };

  const mapToggle =
    state.lat !== null ? (
      <Button
        variant={state.view === "map" ? "secondary" : "primary"}
        aria-pressed={state.view === "map"}
        onClick={() => {
          navigate({ ...state, view: state.view === "map" ? "list" : "map" });
        }}
      >
        <Icon name="pin" size={18} />{" "}
        {state.view === "map" ? copy.web.search.hideMap : copy.web.search.showMap}
      </Button>
    ) : null;

  return (
    <div className={`${ui("wrap")} ${styles("page")}`}>
      <header className={styles("head")}>
        <p className={ui("eyebrow")}>{copy.web.search.heroKicker}</p>
        <h1 className={styles("title")}>{copy.web.search.heroTitle}</h1>
        <p className={styles("intro")}>{copy.web.search.intro}</p>
      </header>

      <form className={styles("searchBar")} onSubmit={(event) => void submit(event)} role="search">
        <div className={styles("searchFields")}>
          <TextField
            label={copy.web.search.whatLabel}
            hint={copy.web.search.whatHint}
            value={draft.q}
            maxLength={100}
            onChange={(event) => {
              setDraft({ ...draft, q: event.target.value });
            }}
          />
          <TextField
            id="search-where"
            label={copy.web.search.whereLabel}
            hint={copy.web.search.whereHint}
            required
            value={draft.where}
            maxLength={100}
            autoComplete="address-level2"
            error={formError}
            onChange={(event) => {
              setDraft({ ...draft, where: event.target.value, lat: null, lng: null });
            }}
          />
          <Button type="submit" large>
            <Icon name="search" size={18} /> {copy.web.search.search}
          </Button>
        </div>
        <div className={styles("searchExtra")}>
          <Button variant="ghost" onClick={useMyLocation} busy={locating}>
            <Icon name="pin" size={18} />{" "}
            {locating ? copy.web.search.finding : copy.web.search.useLocation}
          </Button>
          <p>{copy.web.search.locationNote}</p>
        </div>
        <p className={styles("hint")} role="status">
          {chooseHint && draft.category && !draft.where ? copy.web.search.chooseWhere : ""}
        </p>
      </form>

      <section className={styles("filters")} aria-label={copy.web.search.filters}>
        <fieldset className={styles("categories")}>
          <legend className={styles("filterLabel")}>{copy.web.search.category}</legend>
          <div className={styles("chips")}>
            {[
              { value: "", label: copy.web.search.anyCategory },
              ...PROVIDER_CATEGORIES.map((category) => ({
                value: category,
                label: CATEGORY_LABELS[category],
              })),
            ].map((option) => {
              const category = PROVIDER_CATEGORIES.find((c) => c === option.value);
              return (
                <label key={option.value || "any"} className={styles("chip")}>
                  <input
                    type="radio"
                    name="category"
                    value={option.value}
                    checked={(draft.category ?? "") === option.value}
                    onChange={() => {
                      applyFilter({ ...draft, category: category ?? null });
                    }}
                  />
                  <Icon name={category ? CATEGORY_ICONS[category] : "sliders"} size={17} />
                  <span>{option.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className={styles("filterRow")}>
          <div className={styles("distance")}>
            <SelectField
              label={copy.web.search.distanceLabel}
              required
              value={String(draft.radiusKm)}
              onChange={(event) => {
                applyFilter({ ...draft, radiusKm: Number(event.target.value) });
              }}
              options={RADIUS_OPTIONS.map((km) => ({
                value: String(km),
                label: fill(copy.web.search.within, { km }),
              }))}
            />
          </div>
          <div className={styles("toggles")}>
            <Checkbox
              label={copy.web.search.openNow}
              checked={draft.openNow}
              onChange={(event) => {
                applyFilter({ ...draft, openNow: event.target.checked });
              }}
            />
            <Checkbox
              label={copy.web.search.verifiedOnly}
              checked={draft.verifiedOnly}
              onChange={(event) => {
                applyFilter({ ...draft, verifiedOnly: event.target.checked });
              }}
            />
          </div>
          <p className={styles("means")}>
            <Icon name="shield" size={18} />
            <span>
              <strong>{copy.web.search.verificationMeansTitle}</strong>{" "}
              {copy.web.search.verificationMeansBody}
            </span>
          </p>
        </div>
      </section>

      {places.length > 0 ? (
        <nav aria-label={copy.web.search.otherPlaces} className={styles("places")}>
          <span>{copy.web.search.didYouMean}</span>
          {places.map((place) => (
            <button
              key={`${place.label}-${String(place.location.lat)}`}
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                setPlaces([]);
                navigate({
                  ...state,
                  where: place.label,
                  lat: place.location.lat,
                  lng: place.location.lng,
                });
              }}
            >
              {place.label}
            </button>
          ))}
        </nav>
      ) : null}

      <section
        aria-labelledby="results-heading"
        className={hasResults ? styles("results") : styles("resultsSingle")}
      >
        <div className={styles("listColumn")}>
          <div className={styles("resultsHead")}>
            <h2 id="results-heading">
              {state.lat === null
                ? copy.web.search.results
                : fill(copy.web.search.resultsNear, {
                    place: state.where || copy.web.search.chosenPoint,
                  })}
            </h2>
            <p role="status" aria-live="polite" className={styles("count")}>
              {results.status === "ready"
                ? plural(
                    resultCount,
                    results.nextCursor
                      ? copy.web.search.resultCountSoFar
                      : copy.web.search.resultCount,
                  )
                : ""}
            </p>
            {/* Without results the map toggle stays here; with results it heads the map column. */}
            {hasResults ? null : mapToggle}
          </div>

          {results.status === "idle" && state.lat === null && state.where && !formError ? (
            <Loading label={copy.web.search.findingPlace} />
          ) : null}
          {results.status === "idle" && (state.lat === null ? !state.where || formError : false) ? (
            <>
              <EmptyState title={copy.web.search.whereTitle}>
                <p>{copy.web.search.whereBody}</p>
              </EmptyState>
              <ServiceVideos
                selected={draft.category}
                onChoose={(category) => {
                  applyFilter({ ...draft, category });
                  if (state.lat === null) {
                    // No place yet: take the person to "Where?" to finish the search.
                    const where = document.getElementById("search-where");
                    where?.scrollIntoView({ behavior: "smooth", block: "center" });
                    where?.focus({ preventScroll: true });
                    setChooseHint(true);
                  }
                }}
              />
            </>
          ) : null}
          {results.status === "loading" ? <Loading label={copy.web.search.searching} /> : null}
          {results.status === "error" ? <ErrorNotice error={results.error} /> : null}
          {results.status === "ready" ? (
            <>
              <div className={styles("disclaimer")}>
                <SiteIcon name="info" size={18} />
                <div>
                  <p>{localizeFixed(results.disclaimer)}</p>
                  {!signedIn ? (
                    <p>
                      {copy.web.search.approximateBefore}{" "}
                      <Link href="/sign-in">{copy.web.search.approximateLink}</Link>.
                    </p>
                  ) : null}
                </div>
              </div>
              {results.items.length === 0 ? (
                <EmptyState title={copy.web.search.noneTitle}>
                  <p>{copy.web.search.noneBody}</p>
                </EmptyState>
              ) : (
                <ol className={styles("list")} aria-label={copy.web.search.providers}>
                  {results.items.map((result, index) => (
                    <li key={result.branchId}>
                      <ResultCard
                        result={result}
                        number={index + 1}
                        selected={selected === result.branchId}
                      />
                    </li>
                  ))}
                </ol>
              )}
              {results.nextCursor ? (
                <div className={styles("more")}>
                  <Button
                    variant="secondary"
                    busy={results.loadingMore}
                    onClick={() => void loadMore()}
                  >
                    {results.loadingMore ? copy.web.search.loading : copy.web.search.showMore}{" "}
                    <Icon name="arrow" size={16} />
                  </Button>
                </div>
              ) : null}
            </>
          ) : null}
        </div>

        {hasResults ? (
          <div className={styles("mapColumn")}>
            {showMap && state.lat !== null && state.lng !== null ? (
              <>
                <div className={styles("mapHead")}>{mapToggle}</div>
                <ProviderMap
                  center={{ lat: state.lat, lng: state.lng }}
                  config={mapConfig}
                  selectedId={selected}
                  onSelect={(id) => {
                    setSelected(id);
                    document
                      .getElementById(`result-${id}`)
                      ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
                  }}
                  pins={results.items.map((result, index) => ({
                    id: result.branchId,
                    number: index + 1,
                    label: fill(copy.web.search.pinLabel, {
                      name: result.tradingName,
                      distance: formatDistance(result.distanceKm * 1000),
                    }),
                    location: result.location,
                  }))}
                />
              </>
            ) : (
              <div className={styles("mapTeaser")}>
                <span className={styles("teaserArt")} aria-hidden="true">
                  {results.items.slice(0, 5).map((result, index) => (
                    <span key={result.branchId} className={styles("teaserPin")}>
                      {index + 1}
                    </span>
                  ))}
                </span>
                <p>{copy.web.search.mapTeaser}</p>
                {mapToggle}
              </div>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}

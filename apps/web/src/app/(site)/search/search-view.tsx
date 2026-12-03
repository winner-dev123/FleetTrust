"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import {
  CATEGORY_LABELS,
  type GeocodeResult,
  type MapConfig,
  openingStatusLabel,
  PROVIDER_CATEGORIES,
  type ProviderSearchResult,
  verificationLabel,
  localizeFixed,
} from "@fleettrust/types";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type SubmitEvent, useEffect, useState } from "react";

import { Button } from "@/components/button";
import { Checkbox, SelectField, TextField } from "@/components/field";
import { Badge, EmptyState, ErrorNotice, Loading, Notice } from "@/components/feedback";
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

import { ServiceVideos } from "./service-videos";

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
  return (
    <article
      className="card result-card"
      id={`result-${result.branchId}`}
      style={selected ? { borderColor: "var(--color-focus)", borderWidth: 3 } : undefined}
    >
      <div className="result-card__head">
        <span className="result-card__avatar" aria-hidden="true">
          <Icon name={firstCategory ? CATEGORY_ICONS[firstCategory] : "car"} size={26} />
        </span>
        <div className="result-card__name">
          <h3 className="card__title">
            <span className="result-card__number">{number}. </span>
            <Link href={`/providers/${result.slug}`}>{result.tradingName}</Link>
          </h3>
          <p className="result-card__meta">
            <Icon name="pin" size={15} />
            {[
              result.branchName,
              result.locality,
              fill(
                result.location.approximate
                  ? copy.web.search.distanceApproximate
                  : copy.web.search.distance,
                {
                  distance: formatDistance(result.distanceKm * 1000),
                },
              ),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <Link
          className="result-card__cta"
          href={`/providers/${result.slug}`}
          tabIndex={-1}
          aria-hidden="true"
        >
          {copy.web.search.viewProfile} <Icon name="arrow" size={16} />
        </Link>
      </div>
      <div className="result-card__facts">
        <p>
          <Icon name="clock" size={16} />
          {openingStatusLabel(result.hours)}
        </p>
        <p>
          <Icon name="tools" size={16} />
          {result.categories.map((category) => CATEGORY_LABELS[category]).join(", ")}
          {result.coversSearchLocation ? ` · ${copy.web.search.travelsToYou}` : ""}
        </p>
      </div>
      <ul className="cluster list-plain" aria-label={copy.web.search.verification}>
        {result.verification.map((badge) => (
          <li key={badge.badgeType} style={{ marginTop: 0 }}>
            <Badge tone={badge.status === "verified" ? "verified" : "caution"}>
              {verificationLabel(badge.badgeType, badge.status)}
            </Badge>
          </li>
        ))}
      </ul>
      {result.priceHighlights.length > 0 ? (
        <ul className="result-card__prices list-plain">
          {result.priceHighlights.map((price) => (
            <li key={price.name}>
              {fill(copy.web.search.priceLine, { name: price.name, price: price.label })}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

/** Provider search: a numbered results list (primary) with an optional map of the same results. */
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

  // Sidebar filters apply at once (Figma Make), as soon as a place has been chosen.
  const applyFilter = (next: SearchState) => {
    if (state.lat !== null) navigate(next);
    else setDraft(next);
  };

  return (
    <>
      <section className="page-hero search-hero" aria-labelledby="search-title">
        <div className="page-hero__inner">
          <p className="page-hero__kicker">{copy.web.search.heroKicker}</p>
          <h1 id="search-title">{copy.web.search.heroTitle}</h1>
          <form
            className="search-hero__form"
            onSubmit={(event) => void submit(event)}
            role="search"
          >
            <div className="search-hero__fields">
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
              <Button type="submit">
                {copy.web.search.search} <Icon name="arrow" size={18} />
              </Button>
            </div>
            <p className="search-hero__hint" role="status">
              {chooseHint && draft.category && !draft.where ? copy.web.search.chooseWhere : ""}
            </p>
            <div className="search-hero__extra">
              <Button variant="ghost" onClick={useMyLocation} busy={locating}>
                <Icon name="pin" size={18} />{" "}
                {locating ? copy.web.search.finding : copy.web.search.useLocation}
              </Button>
              <p className="small">{copy.web.search.locationNote}</p>
            </div>
          </form>
          <p className="search-hero__intro">{copy.web.search.intro}</p>
        </div>
      </section>

      <div className="search-page">
        <aside className="filter-panel" aria-label={copy.web.search.filters}>
          <fieldset className="filter-panel__group">
            <legend>{copy.web.search.category}</legend>
            {[
              { value: "", label: copy.web.search.anyCategory },
              ...PROVIDER_CATEGORIES.map((category) => ({
                value: category,
                label: CATEGORY_LABELS[category],
              })),
            ].map((option) => (
              <label key={option.value || "any"} className="filter-option">
                <input
                  type="radio"
                  name="category"
                  value={option.value}
                  checked={(draft.category ?? "") === option.value}
                  onChange={() => {
                    applyFilter({
                      ...draft,
                      category:
                        PROVIDER_CATEGORIES.find((category) => category === option.value) ?? null,
                    });
                  }}
                />
                <span>{option.label}</span>
                <Icon name="check" size={16} />
              </label>
            ))}
          </fieldset>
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
          <div className="filter-panel__checks">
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
          <p className="filter-panel__note">
            <Icon name="shield" size={16} />
            <span>
              <strong>{copy.web.search.verificationMeansTitle}</strong>
              {copy.web.search.verificationMeansBody}
            </span>
          </p>
        </aside>

        <div className="results-panel stack stack--lg">
          {places.length > 0 ? (
            <nav aria-label={copy.web.search.otherPlaces} className="cluster">
              <span className="small">{copy.web.search.didYouMean}</span>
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

          <section aria-labelledby="results-heading" className="stack">
            <div className="cluster cluster--between">
              <h2 id="results-heading">
                {state.lat === null
                  ? copy.web.search.results
                  : fill(copy.web.search.resultsNear, {
                      place: state.where || copy.web.search.chosenPoint,
                    })}
              </h2>
              {state.lat !== null ? (
                <Button
                  variant="secondary"
                  aria-pressed={state.view === "map"}
                  onClick={() => {
                    navigate({ ...state, view: state.view === "map" ? "list" : "map" });
                  }}
                >
                  {state.view === "map" ? copy.web.search.hideMap : copy.web.search.showMap}
                </Button>
              ) : null}
            </div>

            <p role="status" aria-live="polite" className="small muted">
              {results.status === "ready"
                ? plural(
                    resultCount,
                    results.nextCursor
                      ? copy.web.search.resultCountSoFar
                      : copy.web.search.resultCount,
                  )
                : ""}
            </p>

            {results.status === "idle" && state.lat === null && state.where && !formError ? (
              <Loading label={copy.web.search.findingPlace} />
            ) : null}
            {results.status === "idle" &&
            (state.lat === null ? !state.where || formError : false) ? (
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
                <Notice>
                  <p className="small">{localizeFixed(results.disclaimer)}</p>
                  {!signedIn ? (
                    <p className="small">
                      {copy.web.search.approximateBefore}{" "}
                      <Link href="/sign-in">{copy.web.search.approximateLink}</Link>.
                    </p>
                  ) : null}
                </Notice>
                {results.items.length === 0 ? (
                  <EmptyState title={copy.web.search.noneTitle}>
                    <p>{copy.web.search.noneBody}</p>
                  </EmptyState>
                ) : (
                  <div className={state.view === "map" ? "search-layout" : undefined}>
                    <ol className="list-plain" aria-label={copy.web.search.providers}>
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
                    {state.view === "map" && state.lat !== null && state.lng !== null ? (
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
                    ) : null}
                  </div>
                )}
                {results.nextCursor ? (
                  <Button
                    variant="secondary"
                    busy={results.loadingMore}
                    onClick={() => void loadMore()}
                  >
                    {results.loadingMore ? copy.web.search.loading : copy.web.search.showMore}
                  </Button>
                ) : null}
              </>
            ) : null}
          </section>
        </div>
      </div>
    </>
  );
}

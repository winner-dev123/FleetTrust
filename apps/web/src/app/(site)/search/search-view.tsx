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
  VEHICLE_TYPE_LABELS,
  VEHICLE_TYPES,
  verificationLabel,
  localizeFixed,
} from "@fleettrust/types";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type SubmitEvent, useEffect, useState } from "react";

import { Button } from "@/components/button";
import { Checkbox, TextField } from "@/components/field";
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
import { Icon, type IconName } from "@/components/icon";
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
 * Provider search, after the search mockup: a title with the result count, a one-line search
 * bar and a row of filter boxes, then the numbered results on the left and the map on the right.
 * The list is the primary view; the map repeats it and can be hidden.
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
  const [moreOpen, setMoreOpen] = useState(() => state.openNow || state.verifiedOnly);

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

  const t = copy.web.search;
  const resultCount = results.status === "ready" ? results.items.length : 0;
  const located = state.lat !== null && state.lng !== null;
  const showMap = state.view === "map" && located;
  const hasResults = results.status === "ready" && results.items.length > 0;
  const place = state.where || t.chosenPoint;
  const extraFilters = Number(draft.openNow) + Number(draft.verifiedOnly);

  // Filters apply at once, as soon as a place has been chosen.
  const applyFilter = (next: SearchState) => {
    if (state.lat !== null) navigate(next);
    else setDraft(next);
  };

  const mapToggle = located ? (
    <Button
      variant="secondary"
      aria-pressed={state.view === "map"}
      onClick={() => {
        navigate({ ...state, view: state.view === "map" ? "list" : "map" });
      }}
    >
      <Icon name="pin" size={18} /> {state.view === "map" ? t.hideMap : t.showMap}
    </Button>
  ) : null;

  return (
    <div className={`${ui("wrap")} ${styles("page")}`}>
      <header className={styles("head")}>
        <div>
          {located ? null : <p className={ui("eyebrow")}>{t.heroKicker}</p>}
          <h1 className={styles("title")}>
            {located ? fill(t.resultsNear, { place }) : t.heroTitle}
          </h1>
          <p role="status" aria-live="polite" className={styles("count")}>
            {results.status === "ready"
              ? plural(resultCount, results.nextCursor ? t.resultCountSoFar : t.resultCount)
              : ""}
          </p>
          {located ? null : <p className={styles("intro")}>{t.intro}</p>}
        </div>
        {located ? (
          <p className={styles("sorted")}>
            <SiteIcon name="info" size={18} />
            {t.sortedBy}
          </p>
        ) : null}
      </header>

      <form className={styles("searchBar")} onSubmit={(event) => void submit(event)} role="search">
        <div className={styles("searchBox")}>
          <span className={styles("boxIcon")} aria-hidden="true">
            <Icon name="search" size={22} />
          </span>
          <TextField
            label={t.whatLabel}
            placeholder={t.whatHint}
            value={draft.q}
            maxLength={100}
            onChange={(event) => {
              setDraft({ ...draft, q: event.target.value });
            }}
          />
        </div>
        <div className={styles("searchBox")}>
          <span className={styles("boxIcon")} aria-hidden="true">
            <Icon name="pin" size={22} />
          </span>
          <TextField
            id="search-where"
            label={t.whereLabel}
            placeholder={t.whereHint}
            required
            value={draft.where}
            maxLength={100}
            autoComplete="address-level2"
            error={formError}
            onChange={(event) => {
              setDraft({ ...draft, where: event.target.value, lat: null, lng: null });
            }}
          />
        </div>
        <Button type="submit" large>
          <Icon name="search" size={18} /> {t.search}
        </Button>
      </form>
      <div className={styles("searchExtra")}>
        <Button variant="ghost" onClick={useMyLocation} busy={locating}>
          <Icon name="pin" size={18} /> {locating ? t.finding : t.useLocation}
        </Button>
        <p>{t.locationNote}</p>
        <p className={styles("hint")} role="status">
          {chooseHint && draft.category && !draft.where ? t.chooseWhere : ""}
        </p>
      </div>

      <section className={styles("filters")} aria-label={t.filters}>
        <div className={styles("filterRow")}>
          <FilterSelect
            id="filter-category"
            icon="tools"
            label={t.category}
            value={draft.category ?? ""}
            options={[
              { value: "", label: t.anyCategory },
              ...PROVIDER_CATEGORIES.map((category) => ({
                value: category,
                label: CATEGORY_LABELS[category],
              })),
            ]}
            onChange={(value) => {
              applyFilter({
                ...draft,
                category: PROVIDER_CATEGORIES.find((c) => c === value) ?? null,
              });
            }}
          />
          <FilterSelect
            id="filter-vehicle"
            icon="car"
            label={t.vehicleType}
            value={draft.vehicleType ?? ""}
            options={[
              { value: "", label: t.anyVehicle },
              ...VEHICLE_TYPES.map((type) => ({ value: type, label: VEHICLE_TYPE_LABELS[type] })),
            ]}
            onChange={(value) => {
              applyFilter({
                ...draft,
                vehicleType: VEHICLE_TYPES.find((type) => type === value) ?? null,
              });
            }}
          />
          <FilterSelect
            id="filter-distance"
            icon="pin"
            label={t.distanceLabel}
            value={String(draft.radiusKm)}
            options={RADIUS_OPTIONS.map((km) => ({
              value: String(km),
              label: fill(t.within, { km }),
            }))}
            onChange={(value) => {
              applyFilter({ ...draft, radiusKm: Number(value) });
            }}
          />
          <Button
            large
            className={styles("moreButton")}
            aria-expanded={moreOpen}
            aria-controls="more-filters"
            onClick={() => {
              setMoreOpen(!moreOpen);
            }}
          >
            <Icon name="sliders" size={20} /> {t.moreFilters}
            {extraFilters > 0 ? <span className={styles("moreCount")}>{extraFilters}</span> : null}
          </Button>
        </div>
        <div id="more-filters" className={styles("moreFilters")} hidden={!moreOpen}>
          <div className={styles("toggles")}>
            <Checkbox
              label={t.openNow}
              checked={draft.openNow}
              onChange={(event) => {
                applyFilter({ ...draft, openNow: event.target.checked });
              }}
            />
            <Checkbox
              label={t.verifiedOnly}
              checked={draft.verifiedOnly}
              onChange={(event) => {
                applyFilter({ ...draft, verifiedOnly: event.target.checked });
              }}
            />
          </div>
          <p className={styles("means")}>
            <Icon name="shield" size={18} />
            <span>
              <strong>{t.verificationMeansTitle}</strong> {t.verificationMeansBody}
            </span>
          </p>
        </div>
      </section>

      {places.length > 0 ? (
        <nav aria-label={t.otherPlaces} className={styles("places")}>
          <span>{t.didYouMean}</span>
          {places.map((option) => (
            <button
              key={`${option.label}-${String(option.location.lat)}`}
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                setPlaces([]);
                navigate({
                  ...state,
                  where: option.label,
                  lat: option.location.lat,
                  lng: option.location.lng,
                });
              }}
            >
              {option.label}
            </button>
          ))}
        </nav>
      ) : null}

      <section
        aria-label={t.results}
        className={hasResults && showMap ? styles("results") : styles("resultsSingle")}
      >
        <div className={styles("listColumn")}>
          {results.status === "idle" && state.lat === null && state.where && !formError ? (
            <Loading label={t.findingPlace} />
          ) : null}
          {results.status === "idle" && (state.lat === null ? !state.where || formError : false) ? (
            <>
              <EmptyState title={t.whereTitle}>
                <p>{t.whereBody}</p>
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
          {results.status === "loading" ? <Loading label={t.searching} /> : null}
          {results.status === "error" ? <ErrorNotice error={results.error} /> : null}
          {results.status === "ready" ? (
            <>
              <div className={styles("disclaimer")}>
                <SiteIcon name="info" size={18} />
                <div>
                  <p>{localizeFixed(results.disclaimer)}</p>
                  {!signedIn ? (
                    <p>
                      {t.approximateBefore} <Link href="/sign-in">{t.approximateLink}</Link>.
                    </p>
                  ) : null}
                </div>
                {hasResults && !showMap ? mapToggle : null}
              </div>
              {results.items.length === 0 ? (
                <EmptyState title={t.noneTitle}>
                  <p>{t.noneBody}</p>
                </EmptyState>
              ) : (
                <ol className={styles("list")} aria-label={t.providers}>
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
                    variant="ghost"
                    busy={results.loadingMore}
                    onClick={() => void loadMore()}
                  >
                    {results.loadingMore ? t.loading : t.showMore} <Icon name="arrow" size={16} />
                  </Button>
                </div>
              ) : null}
            </>
          ) : null}
        </div>

        {hasResults && showMap && state.lat !== null && state.lng !== null ? (
          <div className={styles("mapColumn")}>
            <div className={styles("mapCard")}>
              <ProviderMap
                center={{ lat: state.lat, lng: state.lng }}
                radiusKm={state.radiusKm}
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
                  label: fill(t.pinLabel, {
                    name: result.tradingName,
                    distance: formatDistance(result.distanceKm * 1000),
                  }),
                  location: result.location,
                }))}
              >
                <p className={styles("mapPlace")}>
                  <Icon name="pin" size={18} />
                  <span>{place}</span>
                </p>
                <div className={styles("mapHide")}>{mapToggle}</div>
                <p className={styles("mapLegend")}>
                  <span className={styles("legendPin")} aria-hidden="true">
                    1
                  </span>
                  {t.mapLegend}
                </p>
              </ProviderMap>
              <p className={styles("mapInfo")}>
                <SiteIcon name="info" size={18} />
                {fill(t.mapRadius, { km: state.radiusKm, place })}
              </p>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}

/**
 * A filter box after the search mockup: an icon, a small label and the current choice. It is a
 * native select underneath, so keyboard and screen reader use stays standard.
 */
function FilterSelect({
  id,
  icon,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  icon: IconName;
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className={styles("filterBox")}>
      <span className={styles("boxIcon")} aria-hidden="true">
        <Icon name={icon} size={24} />
      </span>
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <span className={styles("chevron")} aria-hidden="true">
        <Icon name="chevron" size={18} />
      </span>
    </div>
  );
}

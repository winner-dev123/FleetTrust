"use client";

import { copy } from "@fleettrust/copy";
import { CATEGORY_LABELS, PROVIDER_CATEGORIES, type ProviderCategory } from "@fleettrust/types";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import { Icon } from "@/components/icon";
import { type Suggestion, SuggestInput } from "@/components/suggest-input";
import { CATEGORY_ICONS } from "@/lib/category-icons";
import { useSession } from "@/lib/session";

import stylesModule from "./home.module.css";
import { moduleClasses } from "./module-classes";

const cls = moduleClasses(stylesModule);

const t = copy.web.home;

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

interface Place {
  label: string;
  lat: number;
  lng: number;
}

/**
 * Home search panel (Figma Make) with type-ahead: "what" suggests categories, services providers
 * publish and providers by name; "where" suggests places where providers are and known places,
 * plus the current location. It is still a plain GET form to /search, so it works without
 * JavaScript; a chosen place sends its coordinates so the search page needn't look it up again.
 */
export function HomeSearch() {
  const { api } = useSession();
  const router = useRouter();
  const [what, setWhat] = useState("");
  const [category, setCategory] = useState<ProviderCategory | null>(null);
  const [where, setWhere] = useState("");
  const [place, setPlace] = useState<Place | null>(null);
  const [places, setPlaces] = useState<Map<string, Place>>(new Map());
  const [placesCredit, setPlacesCredit] = useState<string | null>(null);

  const loadWhat = useCallback(
    async (query: string): Promise<Suggestion[]> => {
      const q = fold(query);
      const categories: Suggestion[] = PROVIDER_CATEGORIES.filter((c) =>
        fold(CATEGORY_LABELS[c]).includes(q),
      ).map((c) => ({
        key: `category:${c}`,
        label: CATEGORY_LABELS[c],
        detail: t.suggestCategory,
        icon: CATEGORY_ICONS[c],
      }));
      const found = await api.suggestServices(query, { limit: 5 }).catch(() => null);
      return [
        ...categories.slice(0, 3),
        ...(found?.services ?? []).map((s) => ({
          key: `service:${s.name}`,
          label: s.name,
          detail: t.suggestService,
          icon: CATEGORY_ICONS[s.category],
        })),
        ...(found?.providers ?? []).map((p) => ({
          key: `provider:${p.slug}`,
          label: p.name,
          detail: p.locality ? `${t.suggestProvider} · ${p.locality}` : t.suggestProvider,
          icon: "shield" as const,
        })),
      ].slice(0, 8);
    },
    [api],
  );

  const loadWhere = useCallback(
    async (query: string): Promise<Suggestion[]> => {
      const { places: found, attribution } = await api.suggestPlaces(query, { limit: 6 });
      setPlacesCredit(attribution);
      setPlaces(
        new Map(
          found.map((p) => [
            `place:${p.label}`,
            { label: p.label, lat: p.location.lat, lng: p.location.lng },
          ]),
        ),
      );
      return found.map((p) => ({
        key: `place:${p.label}`,
        label: p.label,
        detail: t.suggestPlace,
        icon: "pin" as const,
      }));
    },
    [api],
  );

  const hereOption: Suggestion = { key: "here", label: t.suggestHere, icon: "pin" };

  function shareCurrentLocation() {
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setWhere(copy.web.search.yourLocation);
        setPlace({
          label: copy.web.search.yourLocation,
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      () => undefined,
      { maximumAge: 300_000, timeout: 15_000 },
    );
  }

  return (
    <form className={cls("searchPanel")} action="/search" method="get" role="search">
      <div className={cls("searchField")}>
        <label htmlFor="home-q">{t.whatLabel}</label>
        <div className={cls("inputWrap")}>
          <SuggestInput
            id="home-q"
            // A chosen category is sent as `category`; the text then only labels it.
            name={category ? undefined : "q"}
            maxLength={100}
            placeholder={t.whatPlaceholder}
            renderBefore={<Icon name="search" size={21} />}
            value={what}
            onValueChange={(value) => {
              setWhat(value);
              setCategory(null);
            }}
            load={loadWhat}
            onPick={(option) => {
              const [kind, id = ""] = option.key.split(/:(.*)/s);
              if (kind === "provider") {
                router.push(`/providers/${encodeURIComponent(id)}`);
                return;
              }
              setWhat(option.label);
              setCategory(
                kind === "category" ? (PROVIDER_CATEGORIES.find((c) => c === id) ?? null) : null,
              );
            }}
          />
          {category ? <input type="hidden" name="category" value={category} /> : null}
        </div>
      </div>
      <div className={cls("divider")} />
      <div className={`${cls("searchField")} ${cls("location")}`}>
        <label htmlFor="home-where">{t.whereLabel}</label>
        <div className={cls("inputWrap")}>
          <SuggestInput
            id="home-where"
            name="where"
            maxLength={100}
            placeholder={t.wherePlaceholder}
            renderBefore={<Icon name="pin" size={21} />}
            value={where}
            onValueChange={(value) => {
              setWhere(value);
              setPlace(null);
            }}
            load={loadWhere}
            idleOptions={[hereOption]}
            footer={placesCredit}
            onPick={(option) => {
              if (option.key === "here") {
                shareCurrentLocation();
                return;
              }
              const chosen = places.get(option.key);
              setWhere(option.label);
              setPlace(chosen ?? null);
            }}
          />
          {place ? (
            <>
              <input type="hidden" name="lat" value={place.lat.toFixed(5)} />
              <input type="hidden" name="lng" value={place.lng.toFixed(5)} />
            </>
          ) : null}
        </div>
      </div>
      <button className={cls("searchButton")} type="submit">
        {t.search} <Icon name="arrow" size={19} />
      </button>
    </form>
  );
}

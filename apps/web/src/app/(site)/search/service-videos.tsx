"use client";

import { copy } from "@fleettrust/copy";
import { CATEGORY_LABELS, type ProviderCategory } from "@fleettrust/types";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { Icon } from "@/components/icon";
import { CATEGORY_ICONS } from "@/lib/category-icons";

const t = copy.web.search;

/**
 * One short, silent clip per category in public/videos/services (Pexels licence: free to use,
 * no attribution required). Re-encoded to 640×360, 8 s, H.264 without audio, plus a WebP poster.
 * Sources (pexels.com/video/…): workshop 14514413, towing 34231503, tyres 8987081,
 * mobile_mechanic 30125402, fuel_station 9109484, parts 7019180, parking 9100884.
 */
const SERVICES: readonly { category: ProviderCategory; text: () => string }[] = [
  { category: "workshop", text: () => t.serviceWorkshop },
  { category: "towing", text: () => t.serviceTowing },
  { category: "tyres", text: () => t.serviceTyres },
  { category: "mobile_mechanic", text: () => t.serviceMobile },
  { category: "fuel_station", text: () => t.serviceFuel },
  { category: "parts", text: () => t.serviceParts },
  { category: "parking", text: () => t.serviceParking },
];

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeMotion(onChange: () => void): () => void {
  const media = window.matchMedia(REDUCED_MOTION);
  media.addEventListener("change", onChange);
  return () => {
    media.removeEventListener("change", onChange);
  };
}

/** Still posters only for reduced motion or a data-saver connection. */
function prefersStill(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return window.matchMedia(REDUCED_MOTION).matches || connection?.saveData === true;
}

/** A clip that plays only while on screen (and when motion is allowed), muted and looping. */
function ServiceClip({ category, playing }: { category: ProviderCategory; playing: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible(entry?.isIntersecting ?? false);
      },
      { threshold: 0.35 },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    if (playing && visible) {
      element.play().catch(() => undefined);
    } else {
      element.pause();
    }
  }, [playing, visible]);

  return (
    <video
      ref={video}
      className="service-video__clip"
      src={`/videos/services/${category}.mp4`}
      poster={`/videos/services/${category}.webp`}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      tabIndex={-1}
      disablePictureInPicture
    />
  );
}

/**
 * Before a search: what each service covers, as short clips with a sentence each. Choosing one
 * selects that category; the text carries the meaning, so the clips are decorative.
 */
export function ServiceVideos({
  selected,
  onChoose,
}: {
  selected: ProviderCategory | null;
  onChoose: (category: ProviderCategory) => void;
}) {
  const still = useSyncExternalStore(subscribeMotion, prefersStill, () => true);
  const [paused, setPaused] = useState(false);
  const playing = !still && !paused;

  return (
    <section className="service-videos" aria-labelledby="service-videos-title">
      <div className="service-videos__head">
        <div>
          <h2 id="service-videos-title">{t.servicesTitle}</h2>
          <p className="muted">{t.servicesIntro}</p>
        </div>
        {still ? null : (
          <button
            type="button"
            className="btn btn--ghost service-videos__toggle"
            aria-pressed={paused}
            onClick={() => {
              setPaused((value) => !value);
            }}
          >
            {paused ? t.playVideos : t.pauseVideos}
          </button>
        )}
      </div>
      <ul className="service-videos__grid">
        {SERVICES.map(({ category, text }) => (
          <li key={category}>
            <button
              type="button"
              className="service-video"
              aria-pressed={selected === category}
              onClick={() => {
                onChoose(category);
              }}
            >
              <span className="service-video__media">
                <ServiceClip category={category} playing={playing} />
                <span className="service-video__icon" aria-hidden="true">
                  <Icon name={CATEGORY_ICONS[category]} size={18} />
                </span>
                {selected === category ? (
                  <span className="service-video__selected">
                    <Icon name="check" size={14} /> {t.serviceSelected}
                  </span>
                ) : null}
              </span>
              <span className="service-video__body">
                <strong>{CATEGORY_LABELS[category]}</strong>
                <span>{text()}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

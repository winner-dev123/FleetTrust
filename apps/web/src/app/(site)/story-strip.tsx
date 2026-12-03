"use client";

import { copy, fill } from "@fleettrust/copy";
import { type ReactNode, useEffect, useRef, useState } from "react";

import styles from "./story.module.css";

const t = copy.web.home;
const cls = (...names: string[]): string => names.map((name) => styles[name] ?? "").join(" ");

export const STORY_PARTS = 5;

/* --- Scene pieces (simple line icons on a 320 × 180 canvas) -------------------------------- */

function Road() {
  return (
    <g className={cls("road")}>
      <path d="M0 152h320" />
      <path className={cls("roadDash")} d="M12 164h28M72 164h28M132 164h28M192 164h28M252 164h28" />
    </g>
  );
}

function Car({ x = 0, className = "" }: { x?: number; className?: string }) {
  return (
    <g className={className}>
      <g transform={`translate(${String(x)} 0)`}>
        <path
          className={cls("carBody")}
          d="M42 140h132a10 10 0 0 0 10-10v-12a10 10 0 0 0-8-9.8l-24-5.2-20-22a12 12 0 0 0-8.9-4H74a12 12 0 0 0-10.4 6L50 107l-10 3.6A10 10 0 0 0 32 120v10a10 10 0 0 0 10 10Z"
        />
        <path
          className={cls("carGlass")}
          d="M76 92h26v15H66l6.6-11A6 6 0 0 1 76 92ZM110 92h14a6 6 0 0 1 4.5 2l11 13H110Z"
        />
        <circle className={cls("wheel")} cx="74" cy="140" r="13" />
        <circle className={cls("wheel")} cx="150" cy="140" r="13" />
        <circle className={cls("hub")} cx="74" cy="140" r="4" />
        <circle className={cls("hub")} cx="150" cy="140" r="4" />
      </g>
    </g>
  );
}

function Person({ className = "" }: { className?: string }) {
  return (
    <g className={className}>
      <circle className={cls("skin")} cx="0" cy="-58" r="10" />
      <path className={cls("shirt")} d="M-13 -2v-30a13 13 0 0 1 26 0v30Z" />
      <path className={cls("ink")} d="M-6 -2v22M6 -2v22" />
    </g>
  );
}

function Triangle({ x, y, className = "" }: { x: number; y: number; className?: string }) {
  return (
    <g className={className}>
      <g transform={`translate(${String(x)} ${String(y)})`}>
        <path className={cls("warn")} d="M0 -22 20 12H-20Z" />
        <path className={cls("ink")} d="M0 -8v8M0 5v.5" />
      </g>
    </g>
  );
}

/* --- The five scenes ------------------------------------------------------------------------ */

function SceneBreakdown() {
  return (
    <>
      <Road />
      <g className={cls("shake")}>
        <Car x={40} />
      </g>
      <g className={cls("smoke")}>
        <circle cx="196" cy="96" r="9" />
        <circle cx="206" cy="84" r="11" />
        <circle cx="200" cy="70" r="13" />
      </g>
      <g className={cls("popIn")}>
        <circle className={cls("dashLight")} cx="262" cy="56" r="20" />
        <path className={cls("ink")} d="M262 45v13M262 66v.5" />
      </g>
    </>
  );
}

function SceneStepOut() {
  return (
    <>
      <Road />
      <Car x={10} />
      <circle className={cls("hazard", "blink")} cx="44" cy="114" r="5" />
      <circle className={cls("hazard", "blink")} cx="190" cy="114" r="5" />
      <g transform="translate(232 152)">
        <Person className={cls("slideIn")} />
      </g>
      <Triangle x={286} y={140} className={cls("popIn", "late")} />
    </>
  );
}

function ScenePhone() {
  return (
    <>
      <Road />
      <Car x={-30} className={cls("faded")} />
      <g className={cls("riseIn")}>
        <rect className={cls("phone")} x="150" y="22" width="78" height="134" rx="14" />
        <rect className={cls("screen")} x="158" y="34" width="62" height="104" rx="6" />
        <path className={cls("appMark")} d="M189 52l12 5v9c0 8-6 13-12 16-6-3-12-8-12-16v-9Z" />
        <path className={cls("inkLight")} d="m184 66 4 4 7-8" />
        <rect className={cls("sendButton")} x="166" y="110" width="46" height="16" rx="8" />
        <circle className={cls("tap")} cx="189" cy="118" r="10" />
      </g>
      <g className={cls("fly")}>
        <path className={cls("plane")} d="m246 70 52-22-16 50-12-18Z" />
        <path className={cls("ink")} d="m270 80 28-32" />
      </g>
    </>
  );
}

function SceneOnTheWay() {
  return (
    <>
      <Road />
      <Car x={130} />
      <g className={cls("driveIn")}>
        <path className={cls("van")} d="M14 140h86v-46a8 8 0 0 0-8-8H22a8 8 0 0 0-8 8Z" />
        <path
          className={cls("vanCab")}
          d="M100 140h30a6 6 0 0 0 6-6v-16l-12-18a6 6 0 0 0-5-3h-19Z"
        />
        <path className={cls("inkLight")} d="m44 104 16 16M60 104l-16 16" />
        <circle className={cls("wheel")} cx="40" cy="140" r="12" />
        <circle className={cls("wheel")} cx="114" cy="140" r="12" />
        <path className={cls("speed")} d="M-6 100h-18M-2 114h-26M-6 128h-16" />
      </g>
      <g className={cls("pinDrop")}>
        <path className={cls("pin")} d="M242 70c0 14-18 28-18 28s-18-14-18-28a18 18 0 1 1 36 0Z" />
        <circle className={cls("pinDot")} cx="224" cy="70" r="6" />
      </g>
    </>
  );
}

function SceneFixed() {
  return (
    <>
      <Road />
      <Car x={20} className={cls("rollAway")} />
      <g transform="translate(248 152)">
        <Person />
      </g>
      <g className={cls("wrench")}>
        <path
          className={cls("tool")}
          d="M270 78a10 10 0 0 0-12-12l7 7-6 6-7-7a10 10 0 0 0 12 12l14 14a4 4 0 0 0 6-6Z"
        />
      </g>
      <g className={cls("popIn", "late")}>
        <circle className={cls("done")} cx="118" cy="52" r="20" />
        <path className={cls("inkLight")} d="m108 52 7 7 13-14" />
      </g>
      <g className={cls("sparkle")}>
        <path d="M158 34v10M153 39h10" />
        <path d="M84 30v8M80 34h8" />
        <path d="M146 72v8M142 76h8" />
      </g>
    </>
  );
}

const SCENES: readonly {
  scene: () => ReactNode;
  title: () => string;
  body: () => string;
  sfx: () => string;
}[] = [
  {
    scene: SceneBreakdown,
    title: () => t.story1Title,
    body: () => t.story1Body,
    sfx: () => t.story1Sfx,
  },
  {
    scene: SceneStepOut,
    title: () => t.story2Title,
    body: () => t.story2Body,
    sfx: () => t.story2Sfx,
  },
  {
    scene: ScenePhone,
    title: () => t.story3Title,
    body: () => t.story3Body,
    sfx: () => t.story3Sfx,
  },
  {
    scene: SceneOnTheWay,
    title: () => t.story4Title,
    body: () => t.story4Body,
    sfx: () => t.story4Sfx,
  },
  {
    scene: SceneFixed,
    title: () => t.story5Title,
    body: () => t.story5Body,
    sfx: () => t.story5Sfx,
  },
];

/**
 * One part of the comic-strip story told between the home page sections: a drawn panel (inline
 * SVG, decorative) and its caption (the text carries the story). The panel animates once when
 * it scrolls into view; with reduced motion it shows the finished scene.
 */
export function StoryChapter({ part }: { part: number }) {
  const chapter = SCENES[part - 1];
  const root = useRef<HTMLElement>(null);
  const [play, setPlay] = useState(false);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setPlay(true);
          observer.disconnect();
        }
      },
      { threshold: 0.45 },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  if (!chapter) return null;
  const Scene = chapter.scene;
  const titleId = `story-part-${String(part)}`;

  return (
    <figure
      ref={root}
      className={cls("chapter", part % 2 === 0 ? "flip" : "")}
      aria-labelledby={titleId}
      data-play={play ? "true" : undefined}
    >
      <div className={cls("panel")}>
        <span className={cls("number")} aria-hidden="true">
          {part}
        </span>
        <svg viewBox="0 0 320 180" className={cls("scene")} aria-hidden="true" focusable="false">
          <Scene />
        </svg>
        <span className={cls("sfx")} aria-hidden="true">
          {chapter.sfx()}
        </span>
      </div>
      <figcaption className={cls("caption")}>
        <span className={cls("kicker")}>
          {t.storyLabel} · {fill(t.storyPart, { n: part, total: STORY_PARTS })}
        </span>
        <strong id={titleId}>{chapter.title()}</strong>
        <span>{chapter.body()}</span>
        <span className={cls("dots")} aria-hidden="true">
          {SCENES.map((_, index) => (
            <span key={index} data-active={index + 1 <= part ? "true" : undefined} />
          ))}
        </span>
      </figcaption>
    </figure>
  );
}

"use client";

import { copy } from "@fleettrust/copy";
import { useState } from "react";

import { Icon } from "@/components/icon";

import styles from "./hero-story.module.css";

const t = copy.web.home;
const cls = (...names: string[]): string => names.map((name) => styles[name] ?? "").join(" ");

/*
 * The FleetTrust story in one line drawing (dots and lines only), along the bottom of the hero:
 * standing on the hero's bottom edge (no road of its own):
 * the car breaks down, the driver steps out and sends a request from her phone, the request
 * travels as a dotted trail, a tow truck drives in, and the FleetTrust shield draws itself.
 * Every stroke uses pathLength="1" so it can be drawn with stroke-dashoffset. It plays once;
 * "Replay" remounts the drawing to play it again. Reduced motion shows the finished picture.
 */
function Drawing() {
  return (
    <svg
      className={cls("drawing")}
      viewBox="0 14 1180 93.5"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      {/* No road of its own: the wheels stand on the bottom edge of the hero. */}
      {/* Car (breaks down) */}
      <g className={cls("car")}>
        <path
          className={cls("draw", "carLine")}
          pathLength={1}
          d="M62 96V82q0-8 8-9l26-4 18-19q4-4 10-4h44q6 0 10 5l16 18 20 4q8 1 8 9v14h-24M174 96h-70M80 96H62"
        />
        <path
          className={cls("draw", "carLine")}
          pathLength={1}
          d="M120 52h26v16h-42zM152 52h16l16 16h-32z"
        />
        <circle className={cls("draw", "carLine")} pathLength={1} cx="92" cy="96" r="10" />
        <circle className={cls("draw", "carLine")} pathLength={1} cx="186" cy="96" r="10" />
        <circle className={cls("dot", "hazard")} cx="66" cy="84" r="3" />
        <circle className={cls("dot", "hazard")} cx="218" cy="84" r="3" />
      </g>
      <g className={cls("smoke")}>
        <circle className={cls("dot")} cx="206" cy="58" r="3" />
        <circle className={cls("dot")} cx="214" cy="46" r="4" />
        <circle className={cls("dot")} cx="208" cy="32" r="5" />
      </g>

      {/* Driver steps out, phone up */}
      <g className={cls("person")}>
        <circle className={cls("line")} cx="270" cy="46" r="7" />
        <path
          className={cls("line")}
          d="M270 53v24M270 77l-8 19M270 77l8 19M270 60l-9 10M270 60l12-11"
        />
        <path className={cls("line")} d="M281 34h9v14h-9z" />
      </g>

      {/* Signal arcs from the phone */}
      <g className={cls("signal")}>
        <path className={cls("line", "arc")} d="M298 33a10 10 0 0 1 0 16" />
        <path className={cls("line", "arc")} d="M306 27a18 18 0 0 1 0 28" />
        <path className={cls("line", "arc")} d="M314 21a26 26 0 0 1 0 40" />
      </g>

      {/* The request travels as a dotted trail */}
      <path className={cls("dots", "trail")} d="M336 41C460 10 590 10 700 52" />
      <circle className={cls("dot", "pulse")} cx="0" cy="0" r="5" />

      {/* Tow truck drives in (facing left), crane lifts */}
      <g className={cls("truck")}>
        <path
          className={cls("line")}
          d="M722 96V74q0-9 9-11l17-3 13 12h31v24M792 82h140v14h-14M876 96h-104M736 96h-14"
        />
        <path className={cls("line")} d="M733 68h14l7 7h-21z" />
        <circle className={cls("line")} cx="754" cy="96" r="10" />
        <circle className={cls("line")} cx="898" cy="96" r="10" />
        <g className={cls("crane")}>
          <path className={cls("line")} d="M884 82l40-42v20" />
          <circle className={cls("dot")} cx="924" cy="64" r="4" />
        </g>
        <path className={cls("line", "speed")} d="M952 66h30M956 78h40M952 90h26" />
      </g>

      {/* Brand moment: the FleetTrust shield and tick draw themselves */}
      <g className={cls("brand")}>
        <path
          className={cls("draw", "shield")}
          pathLength={1}
          d="M1064 98s24-12 24-33V47l-24-9-24 9v18c0 21 24 33 24 33Z"
        />
        <path className={cls("draw", "tick")} pathLength={1} d="m1053 67 7 7 13-14" />
        <g className={cls("burst")}>
          <circle className={cls("dot")} cx="1064" cy="24" r="2.5" />
          <circle className={cls("dot")} cx="1100" cy="40" r="2.5" />
          <circle className={cls("dot")} cx="1112" cy="72" r="2.5" />
          <circle className={cls("dot")} cx="1028" cy="40" r="2.5" />
          <circle className={cls("dot")} cx="1016" cy="72" r="2.5" />
        </g>
      </g>
    </svg>
  );
}

export function HeroStory() {
  const [run, setRun] = useState(0);
  return (
    <div className={cls("story")}>
      <p className="visually-hidden">{t.heroStoryLabel}</p>
      <Drawing key={run} />
      <button
        type="button"
        className={cls("replay")}
        aria-label={t.heroStoryReplay}
        title={t.heroStoryReplay}
        onClick={() => {
          setRun((value) => value + 1);
        }}
      >
        <Icon name="arrow" size={14} />
      </button>
    </div>
  );
}

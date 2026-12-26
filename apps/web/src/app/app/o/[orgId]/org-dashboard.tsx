"use client";

import type { ReactNode } from "react";

import styles from "./org-dashboard.module.css";

/** Class names from the dashboard stylesheet (missing names resolve to nothing). */
export const cls = (...names: (string | false | null | undefined)[]): string =>
  names
    .filter((name): name is string => Boolean(name))
    .map((name) => styles[name] ?? "")
    .join(" ");

/**
 * The greeting at the top of an organization home: a small kicker, the serif greeting with the
 * organization's name, a lede, and status or actions on the right.
 */
export function HomeHeader({
  kicker,
  title,
  documentTitle,
  lede,
  side,
}: {
  kicker: string;
  title: string;
  documentTitle: string;
  lede: ReactNode;
  side?: ReactNode;
}) {
  return (
    <header className={`page-header ${cls("header")}`}>
      <title>{`${documentTitle} · FleetTrust`}</title>
      <div>
        <p className="page-header__eyebrow">{kicker}</p>
        <h1>
          {title}
          <span className={cls("dot")} aria-hidden="true" />
        </h1>
        <div className={`muted page-header__lede ${cls("lede")}`}>{lede}</div>
      </div>
      {side ? <div className={cls("headerSide")}>{side}</div> : null}
    </header>
  );
}

/** A horizontal progress bar; the words next to it carry the value for assistive technology. */
export function ProgressBar({ value, max }: { value: number; max: number }) {
  const share = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <span className={cls("bar")} aria-hidden="true">
      <span className={cls("barValue")} style={{ width: `${String(share)}%` }} />
    </span>
  );
}

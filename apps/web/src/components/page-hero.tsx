import type { ReactNode } from "react";

import styles from "./page-hero.module.css";

const cls = (name: string): string => styles[name] ?? "";

/**
 * Page title band for document pages (legal notices, accessibility statement), after the legal
 * mockup: a big serif title, a quiet kicker, a short accent rule and an intro line.
 * "emergency" uses the crimson rule.
 */
export function PageHero({
  kicker,
  title,
  intro,
  tone = "default",
  children,
}: {
  kicker?: string;
  title: string;
  intro?: ReactNode;
  tone?: "default" | "emergency";
  children?: ReactNode;
}) {
  return (
    <section
      className={tone === "emergency" ? `${cls("hero")} ${cls("emergency")}` : cls("hero")}
      aria-label={title}
    >
      <div className={cls("inner")}>
        {kicker ? <p className={cls("kicker")}>{kicker}</p> : null}
        <h1 className={cls("title")}>{title}</h1>
        {intro ? <div className={cls("intro")}>{intro}</div> : null}
        {children}
      </div>
    </section>
  );
}

"use client";

import type { InputHTMLAttributes, ReactNode } from "react";

import { Icon, type IconName } from "@/components/icon";

import styles from "./admin.module.css";

/** Class names from the console's CSS module; falsy entries are skipped. */
export function cx(...names: (string | false | null | undefined)[]): string {
  return names
    .filter((name): name is string => typeof name === "string" && name !== "")
    .map((name) => styles[name] ?? "")
    .join(" ");
}

/** Line icons the shared set doesn't have (24 px grid, 1.8 px stroke). Decorative. */
export type ExtraIconName = "lock" | "info" | "eye" | "edit" | "doc" | "key" | "phone" | "refresh";

export function ExtraIcon({ name, size = 20 }: { name: ExtraIconName; size?: number }) {
  const paths: Record<ExtraIconName, ReactNode> = {
    lock: (
      <>
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14.5v2.5" />
      </>
    ),
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v6M12 7.5h.01" />
      </>
    ),
    eye: (
      <>
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    edit: (
      <>
        <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" />
        <path d="m13.5 6.5 4 4" />
      </>
    ),
    doc: (
      <>
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
        <path d="M14 3v5h5M9 13h6M9 17h6" />
      </>
    ),
    key: (
      <>
        <circle cx="8" cy="15" r="4" />
        <path d="m11 12 9-9M16 7l3 3M14 9l2 2" />
      </>
    ),
    phone: (
      <>
        <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
        <path d="M11 18.5h2" />
      </>
    ),
    refresh: (
      <>
        <path d="M20 11a8 8 0 0 0-14.8-4M4 4v4h4M4 13a8 8 0 0 0 14.8 4M20 20v-4h-4" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  );
}

export type DiscTone = "primary" | "good" | "caution" | "neutral" | "filled";

/** A soft round icon holder, as on every card of the mockups. */
export function Disc({
  icon,
  extra,
  tone = "primary",
  size,
}: {
  icon?: IconName;
  extra?: ExtraIconName;
  tone?: DiscTone;
  size?: "small" | "large";
}) {
  const iconSize = size === "large" ? 28 : size === "small" ? 18 : 22;
  return (
    <span
      className={cx(
        "disc",
        tone === "good" && "discGood",
        tone === "caution" && "discCaution",
        tone === "neutral" && "discNeutral",
        tone === "filled" && "discFilled",
        size === "large" && "discLarge",
        size === "small" && "discSmall",
      )}
      aria-hidden="true"
    >
      {extra ? <ExtraIcon name={extra} size={iconSize} /> : null}
      {!extra && icon ? <Icon name={icon} size={iconSize} /> : null}
    </span>
  );
}

/**
 * A card title row: icon disc, heading and a line under it, controls on the right. The heading
 * names the card's section, so screen readers can jump between cards.
 */
export function CardHead({
  id,
  icon,
  extra,
  tone,
  title,
  subtitle,
  end,
  level = 2,
}: {
  id?: string;
  icon?: IconName;
  extra?: ExtraIconName;
  tone?: DiscTone;
  title: ReactNode;
  subtitle?: ReactNode;
  end?: ReactNode;
  level?: 2 | 3;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <div className={cx("cardHead")}>
      {icon || extra ? <Disc icon={icon} extra={extra} tone={tone} /> : null}
      <div className={cx("cardHeadText")}>
        <Heading id={id}>{title}</Heading>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {end ? <div className={cx("cardHeadEnd")}>{end}</div> : null}
    </div>
  );
}

/** On/off control: a checkbox announced as a switch, with its state written beside it. */
export function Switch({
  label,
  stateText,
  ...rest
}: { label: string; stateText: string } & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "role"
>) {
  return (
    <label className={cx("switch")}>
      <input {...rest} type="checkbox" role="switch" aria-label={label} />
      <span aria-hidden="true">{stateText}</span>
    </label>
  );
}

/** Initials for an avatar disc: from the name, else the email. */
export function initials(name: string | null, email: string | null): string {
  const fromName = (name ?? "").trim();
  const fromEmail = (email ?? "").split("@")[0] ?? "";
  const source = fromName !== "" ? fromName : fromEmail !== "" ? fromEmail : "?";
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  const letters =
    parts.length > 1 ? `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}` : source.slice(0, 2);
  return letters.toUpperCase();
}

/** Today's date as the header shows it ("25 December 2026"). */
export function todayLabel(): string {
  return new Intl.DateTimeFormat("en", { day: "numeric", month: "long", year: "numeric" }).format(
    new Date(),
  );
}

/** Icon for an audited action, by its family ("moderation.", "verification.", …). */
export function actionIcon(action: string): IconName {
  const family = action.split(".")[0] ?? "";
  if (family === "verification" || family === "badge") return "shield";
  if (family === "plan" || family === "entitlement") return "file";
  if (family === "staff") return "users";
  if (family === "support") return "inbox";
  if (family === "user" || family === "power_user") return "user";
  if (family === "feature" || family === "settings") return "sliders";
  if (family === "taxonomy" || family === "service_category") return "tools";
  if (
    family === "moderation" ||
    family === "content_report" ||
    family === "article" ||
    family === "article_comment" ||
    family === "group" ||
    family === "job"
  )
    return "flag";
  return "clock";
}

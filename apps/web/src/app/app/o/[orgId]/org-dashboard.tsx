"use client";

import type { MyOrganization } from "@fleettrust/types";
import Link from "next/link";
import type { ReactNode } from "react";

import { Icon, type IconName } from "@/components/icon";
import { appNavigation } from "@/lib/nav";

import styles from "./org-dashboard.module.css";

/** Class names from the dashboard stylesheet (missing names resolve to nothing). */
export const cls = (...names: (string | false | null | undefined)[]): string =>
  names
    .filter((name): name is string => Boolean(name))
    .map((name) => styles[name] ?? "")
    .join(" ");

/** The hero card at the top of an organization dashboard. */
export function OrgHero({
  kicker,
  title,
  meta,
  actions,
}: {
  kicker: string;
  title: string;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className={cls("hero")}>
      <title>{`${title} · FleetTrust`}</title>
      <div>
        <p className={cls("kicker")}>{kicker}</p>
        <h1>{title}</h1>
        {meta ? <div className={cls("meta")}>{meta}</div> : null}
      </div>
      {actions ? <div className={cls("heroActions")}>{actions}</div> : null}
    </header>
  );
}

/** A dashboard panel with an icon heading and an optional link. */
export function Panel({
  id,
  icon,
  title,
  link,
  children,
  className,
}: {
  id: string;
  icon: IconName;
  title: string;
  link?: { href: string; label: string };
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`${cls("panel")} ${className ?? ""}`} aria-labelledby={id}>
      <div className={cls("panelHead")}>
        <h2 id={id}>
          <span className={cls("panelIcon")}>
            <Icon name={icon} size={18} />
          </span>
          {title}
        </h2>
        {link ? (
          <Link className={cls("panelLink")} href={link.href}>
            {link.label}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

const SHORTCUT_ICONS: Record<string, IconName> = {
  profile: "building",
  branches: "pin",
  services: "tools",
  inquiries: "message",
  vehicles: "car",
  incidents: "alert",
  jobs: "user",
  members: "user",
  usage: "monitor",
};

/**
 * Shortcut tiles to the organization's other pages: the same items (and permission checks) as
 * the side navigation, without the overview itself.
 */
export function Shortcuts({ membership, title }: { membership: MyOrganization; title: string }) {
  const base = `/app/o/${membership.organization.id}`;
  const items =
    appNavigation([membership], { isStaff: false })
      .at(1)
      ?.items.filter((item) => item.href !== base) ?? [];
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="org-shortcuts">
      <h2 id="org-shortcuts" className={cls("sectionTitle")}>
        {title}
      </h2>
      <ul className={cls("shortcuts")}>
        {items.map((item) => (
          <li key={item.href}>
            <Link className={cls("shortcut")} href={item.href}>
              <span className={cls("shortcutIcon")}>
                <Icon
                  name={SHORTCUT_ICONS[item.href.slice(base.length + 1)] ?? "arrow"}
                  size={18}
                />
              </span>
              <span>{item.label}</span>
              <span className={cls("arrow")}>
                <Icon name="arrow" size={16} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

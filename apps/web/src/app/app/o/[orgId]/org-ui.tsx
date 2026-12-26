"use client";

import type { ReactNode } from "react";

import { Icon, type IconName } from "@/components/icon";

import styles from "./org-pages.module.css";

/** Class names from the shared organization page stylesheet (missing names resolve to nothing). */
export const pcls = (...names: (string | false | null | undefined)[]): string =>
  names
    .filter((name): name is string => Boolean(name))
    .map((name) => styles[name] ?? "")
    .join(" ");

/**
 * A white section card from the mockups: a terracotta line icon, a title with a one-line lead,
 * optional controls on the right, then the body.
 */
export function SectionCard({
  id,
  icon,
  title,
  lead,
  actions,
  children,
  className,
}: {
  id: string;
  /** An icon name from the shared set, or an inline SVG element. */
  icon?: ReactNode;
  title: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`${pcls("section")} ${className ?? ""}`} aria-labelledby={id}>
      <div className={pcls("sectionHead")}>
        {icon ? (
          <span className={pcls("sectionIcon")} aria-hidden="true">
            {typeof icon === "string" ? <Icon name={icon as IconName} size={26} /> : icon}
          </span>
        ) : null}
        <div className={pcls("sectionHeading")}>
          <h2 id={id} className={pcls("sectionTitle")}>
            {title}
          </h2>
          {lead ? <p className={pcls("sectionLead")}>{lead}</p> : null}
        </div>
        {actions ? <div className={pcls("sectionActions")}>{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

/** Line icons not in the shared set (24 px grid, 1.8 px stroke, decorative). */
function Svg({ size = 20, children }: { size?: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function TrashIcon({ size }: { size?: number }) {
  return (
    <Svg {...(size ? { size } : {})}>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
    </Svg>
  );
}

export function CloseIcon({ size }: { size?: number }) {
  return (
    <Svg {...(size ? { size } : {})}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Svg>
  );
}

export function BriefcaseIcon({ size }: { size?: number }) {
  return (
    <Svg {...(size ? { size } : {})}>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18M11 13v2h2v-2" />
    </Svg>
  );
}

export function MailIcon({ size }: { size?: number }) {
  return (
    <Svg {...(size ? { size } : {})}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m4 7 8 6 8-6" />
    </Svg>
  );
}

/** Initials in a soft disc, for people without a photo. */
export function Avatar({ name }: { name: string }) {
  const initials =
    name
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "?";
  return (
    <span className={pcls("avatar")} aria-hidden="true">
      {initials}
    </span>
  );
}

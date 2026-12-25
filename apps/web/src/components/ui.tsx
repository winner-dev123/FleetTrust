import Link from "next/link";
import type { ReactNode } from "react";

import { Icon, type IconName } from "./icon";

/**
 * Building blocks of the signed-in design (cream canvas, white cards, terracotta accents):
 * stat cards, titled panels with a "View all" link, rows inside panels and toolbars over tables.
 * Pages compose these instead of styling their own boxes.
 */

export type Tone = "primary" | "good" | "caution" | "danger" | "neutral";

/** A headline number: label on top, big value, a soft icon disc on the right, a detail line. */
export function StatCard({
  label,
  value,
  detail,
  icon,
  tone = "primary",
  href,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  icon: IconName;
  tone?: Tone;
  href?: string;
}) {
  const body = (
    <>
      <span className="stat-card__label">{label}</span>
      <span className="stat-card__value">{value}</span>
      <span className="stat-card__disc" aria-hidden="true">
        <Icon name={icon} size={24} />
      </span>
      {detail ? <span className="stat-card__detail">{detail}</span> : null}
    </>
  );
  return href ? (
    <Link className={`stat-card stat-card--${tone}`} href={href}>
      {body}
    </Link>
  ) : (
    <div className={`stat-card stat-card--${tone}`}>{body}</div>
  );
}

/** A row of stat cards (four across on wide screens). */
export function StatGrid({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <section className="stat-grid" aria-label={label}>
      {children}
    </section>
  );
}

/**
 * A white card with a title row (optional icon, optional "View all" link) and a body.
 * `footer` adds a centred link under the body, as in "View all open incidents →".
 */
export function Panel({
  id,
  title,
  icon,
  action,
  extra,
  footer,
  children,
  className,
}: {
  id?: string;
  title?: ReactNode;
  icon?: IconName;
  /** A "View all" style link in the title row; `extra` puts other controls there instead. */
  action?: { href: string; label: string; hint?: string };
  extra?: ReactNode;
  footer?: { href: string; label: string };
  children?: ReactNode;
  className?: string;
}) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section
      className={className ? `panel ${className}` : "panel"}
      aria-labelledby={title ? headingId : undefined}
    >
      {title ? (
        <div className="panel__head">
          <h2 className="panel__title" id={headingId}>
            {icon ? (
              <span className="panel__icon" aria-hidden="true">
                <Icon name={icon} size={20} />
              </span>
            ) : null}
            {title}
          </h2>
          {action ? (
            <Link className="panel__action" href={action.href}>
              {action.label}
              {action.hint ? <span className="visually-hidden"> {action.hint}</span> : null}
            </Link>
          ) : (
            (extra ?? null)
          )}
        </div>
      ) : null}
      <div className="panel__body">{children}</div>
      {footer ? (
        <Link className="panel__footer" href={footer.href}>
          {footer.label}
          <Icon name="arrow" size={16} />
        </Link>
      ) : null}
    </section>
  );
}

/**
 * One line in a panel list: a leading icon disc or picture, a title with detail lines,
 * an optional trailing slot (pill, time, button) and a chevron when it links somewhere.
 */
export function Row({
  href,
  icon,
  media,
  tone = "primary",
  title,
  detail,
  meta,
  trailing,
}: {
  href?: string;
  icon?: IconName;
  media?: ReactNode;
  tone?: Tone;
  title: ReactNode;
  detail?: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
}) {
  const inner = (
    <>
      {media ? (
        <span className="row__media">{media}</span>
      ) : icon ? (
        <span className={`row__icon row__icon--${tone}`} aria-hidden="true">
          <Icon name={icon} size={20} />
        </span>
      ) : null}
      <span className="row__text">
        <span className="row__title">{title}</span>
        {detail ? <span className="row__detail">{detail}</span> : null}
        {meta ? <span className="row__meta">{meta}</span> : null}
      </span>
      {trailing ? <span className="row__trailing">{trailing}</span> : null}
      {href ? (
        <span className="row__chevron" aria-hidden="true">
          <Icon name="next" size={18} />
        </span>
      ) : null}
    </>
  );
  return (
    <li className="row">
      {href ? (
        <Link className="row__inner" href={href}>
          {inner}
        </Link>
      ) : (
        <div className="row__inner">{inner}</div>
      )}
    </li>
  );
}

export function RowList({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul className="row-list" aria-label={label}>
      {children}
    </ul>
  );
}

/** The centred empty state inside a panel or table card. */
export function EmptyBox({ icon, children }: { icon?: IconName; children: ReactNode }) {
  return (
    <div className="empty-box">
      {icon ? (
        <span className="empty-box__icon" aria-hidden="true">
          <Icon name={icon} size={22} />
        </span>
      ) : null}
      <div>{children}</div>
    </div>
  );
}

/** Search box, filters and actions above a table or list, in one row on wide screens. */
export function Toolbar({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <div className="toolbar" role={label ? "group" : undefined} aria-label={label}>
      {children}
    </div>
  );
}

/** A quiet line of reassurance at the foot of a page ("Trusted by fleets…"). */
export function TrustNote({ children }: { children: ReactNode }) {
  return (
    <p className="trust-note">
      <Icon name="shield" size={18} />
      <span>{children}</span>
    </p>
  );
}

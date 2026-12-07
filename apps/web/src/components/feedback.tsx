import type { ReactNode } from "react";

import { copy } from "@fleettrust/copy";
import { errorMessage } from "@fleettrust/sdk";

import { Icon, type IconName } from "./icon";

export type Tone = "info" | "caution" | "danger" | "success";

/**
 * A message block. `live` makes screen readers announce it when it appears: "polite" for
 * confirmations, "assertive" for errors that block the task.
 */
export function Notice({
  tone = "info",
  title,
  live,
  children,
}: {
  tone?: Tone;
  title?: ReactNode;
  live?: "polite" | "assertive";
  children?: ReactNode;
}) {
  const role = live === "assertive" ? "alert" : live === "polite" ? "status" : undefined;
  return (
    <div className={`notice notice--${tone}`} role={role}>
      {title ? <strong className="notice__title">{title}</strong> : null}
      {children}
    </div>
  );
}

export function ErrorNotice({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <Notice tone="danger" live="assertive">
      <p>{errorMessage(error)}</p>
      {onRetry ? (
        <p>
          <button type="button" className="btn btn--ghost" onClick={onRetry}>
            {copy.common.tryAgain}
          </button>
        </p>
      ) : null}
    </Notice>
  );
}

export function Loading({ label = copy.common.loading }: { label?: string }) {
  return (
    <p role="status" aria-live="polite" className="muted">
      {label}
    </p>
  );
}

/** An empty list. `icon` names what is missing (a car, a message); without it, a search glyph. */
export function EmptyState({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: IconName;
  children?: ReactNode;
}) {
  return (
    <div
      className={
        icon ? "card card--muted empty-state empty-state--icon" : "card card--muted empty-state"
      }
    >
      {icon ? (
        <span className="empty-state__icon" aria-hidden="true">
          <Icon name={icon} size={26} />
        </span>
      ) : null}
      <p className="card__title">{title}</p>
      {children}
    </div>
  );
}

export type BadgeTone = "verified" | "caution" | "danger" | "neutral";

/** Text-first status label: the meaning is in the words, never only in the colour (WCAG 1.4.1). */
export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

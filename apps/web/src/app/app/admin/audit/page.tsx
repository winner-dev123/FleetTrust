"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import { errorMessage } from "@fleettrust/sdk";
import { type AuditEntryDto, formatDateTime, titleCase } from "@fleettrust/types";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/field";
import { Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { EmptyBox } from "@/components/ui";
import {
  type AuditFilters as Filters,
  auditQueryFrom,
  EMPTY_AUDIT_FILTERS as EMPTY,
} from "@/lib/admin";
import { useSession } from "@/lib/session";

import { actionIcon, cx, Disc } from "../admin-ui";

const t = copy.web.admin.audit;

/** "staff.role_granted" → "Role granted": the last part of the action, in words. */
function actionTitle(action: string): string {
  const last = action.split(".").filter(Boolean).pop() ?? action;
  return titleCase(last);
}

/**
 * Audit search. Each staff role sees only its own area (super admins see everything), and
 * every search is itself recorded.
 */
export default function AuditPage() {
  const { api } = useSession();
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [items, setItems] = useState<AuditEntryDto[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [scope, setScope] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(next?: string) {
    setBusy(true);
    setError(null);
    try {
      const page = await api.auditSearch(auditQueryFrom(filters, next));
      setItems((current) => (next && current ? [...current, ...page.items] : page.items));
      setCursor(page.nextCursor);
      setScope(page.scope === "all" ? t.everything : page.scope.join(", "));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  const field = (key: keyof Filters, label: string, extra: object = {}) => (
    <TextField
      label={label}
      value={filters[key]}
      onChange={(event) => {
        setFilters({ ...filters, [key]: event.target.value });
      }}
      {...extra}
    />
  );

  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      <section className={cx("card", "filterCard")} aria-labelledby="audit-search">
        <form
          className={cx("filterBody")}
          onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
            event.preventDefault();
            void run();
          }}
        >
          <h2 id="audit-search" className="visually-hidden">
            {t.search}
          </h2>
          <div className={cx("fieldRow")}>
            {field("action", t.action, { hint: t.actionHint })}
            {field("actorEmail", t.doneBy, { type: "email" })}
            {field("targetType", t.targetType, { hint: t.targetTypeHint })}
          </div>
          <div className={cx("fieldRow")}>
            {field("targetId", t.targetId)}
            {field("from", t.from, { type: "date" })}
            {field("to", t.to, { type: "date" })}
            <div className={cx("formActions")}>
              <Button type="submit" busy={busy && items === null}>
                <Icon name="search" size={18} />
                {t.submit}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setFilters(EMPTY);
                }}
              >
                {t.clear}
              </Button>
            </div>
          </div>
        </form>
        <p className={cx("filterFoot")}>
          <span>{items === null ? t.notYet : plural(items.length, t.found)}</span>
          {items !== null ? <span>{fill(t.scope, { scope })}</span> : null}
        </p>
      </section>

      {error ? (
        <Notice tone="danger" live="assertive">
          <p>{error}</p>
        </Notice>
      ) : null}

      {items !== null ? (
        items.length === 0 ? (
          <EmptyBox icon="search">
            <p>{t.empty}</p>
          </EmptyBox>
        ) : (
          <section aria-label={t.entries} className="stack">
            <ul className={cx("events")} aria-label={t.caption}>
              {items.map((entry) => (
                <AuditRow key={entry.id} entry={entry} />
              ))}
            </ul>
            {cursor ? (
              <div className={cx("more")}>
                <Button variant="secondary" busy={busy} onClick={() => void run(cursor)}>
                  {t.older}
                </Button>
              </div>
            ) : null}
          </section>
        )
      ) : null}
    </>
  );
}

function AuditRow({ entry }: { entry: AuditEntryDto }) {
  const who = entry.actor
    ? entry.actor.displayName && entry.actor.email
      ? `${entry.actor.displayName} (${entry.actor.email})`
      : (entry.actor.email ?? entry.actor.displayName ?? entry.actorType)
    : entry.actorType;
  const details = Object.keys(entry.metadata).length > 0 ? JSON.stringify(entry.metadata) : null;
  return (
    <li className={cx("event")}>
      <Disc icon={actionIcon(entry.action)} tone="neutral" />
      <div className={cx("eventText")}>
        <strong>{actionTitle(entry.action)}</strong>
        <span>{fill(t.byLine, { who })}</span>
        <span>
          {t.action}: <code>{entry.action}</code>
        </span>
        <span>
          {fill(t.targetLine, {
            type: entry.targetType,
            id: entry.targetId ?? "—",
          })}
        </span>
        {details ? (
          <span>
            {t.details}: <code>{details}</code>
          </span>
        ) : null}
      </div>
      <div className={cx("eventWhen")}>
        <time dateTime={entry.occurredAt}>{formatDateTime(entry.occurredAt)}</time>
        {entry.requestId ? <span>{fill(t.request, { id: entry.requestId })}</span> : null}
      </div>
    </li>
  );
}

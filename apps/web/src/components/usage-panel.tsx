import { copy, fill } from "@fleettrust/copy";
import {
  CAPABILITIES,
  type CapabilityKey,
  type Entitlement,
  type EntitlementsResponse,
  formatDate,
  usageLabel,
} from "@fleettrust/types";

import { Notice } from "./feedback";
import { Icon, type IconName } from "./icon";
import styles from "./usage-panel.module.css";

const cls = (...names: (string | false | undefined)[]): string =>
  names
    .filter((name): name is string => Boolean(name))
    .map((name) => styles[name] ?? "")
    .join(" ");

const ICONS: Record<CapabilityKey, IconName> = {
  "friend_requests.daily": "users",
  "service_requests.daily": "wrench",
  "articles.daily": "file",
  "groups.daily": "users",
  "staff.seats": "user",
  "branches.max": "building",
};

/**
 * Subscription usage: each limit as a card with what's used, then the plan (activated by staff
 * after external billing, never "paid", ADR-0008). Emergency alerts never appear here: no plan
 * limits them (ADR-0010).
 */
export function UsagePanel({ usage }: { usage: EntitlementsResponse }) {
  const daily = usage.entitlements.filter((entry) => entry.kind === "daily");
  const capacity = usage.entitlements.filter((entry) => entry.kind === "capacity");
  const overLimit = usage.entitlements.filter((entry) => entry.overLimit);

  return (
    <div className={cls("panel")}>
      {overLimit.length > 0 ? (
        <Notice tone="caution" title={copy.web.usage.overLimitTitle}>
          <p>
            {fill(copy.web.usage.overLimitBody, {
              items: overLimit
                .map((entry) => CAPABILITIES[entry.key].label.toLowerCase())
                .join(", "),
            })}
          </p>
        </Notice>
      ) : null}

      {daily.length > 0 ? (
        <section className={cls("group")} aria-labelledby="daily-heading">
          <div className={cls("groupHead")}>
            <h2 id="daily-heading">{fill(copy.web.usage.today, { period: usage.period })}</h2>
            <p>
              <Icon name="calendar" size={18} />
              {fill(copy.web.usage.resets, { timeZone: usage.timeZone })}
            </p>
          </div>
          <ul className={cls("cards")}>
            {daily.map((entry) => (
              <UsageCard
                key={entry.key}
                entry={entry}
                note={
                  entry.source === "override"
                    ? copy.web.usage.setByStaff
                    : entry.source === "grace" && entry.graceUntil
                      ? fill(copy.web.usage.previousUntil, { date: formatDate(entry.graceUntil) })
                      : undefined
                }
              />
            ))}
          </ul>
        </section>
      ) : null}

      {capacity.length > 0 ? (
        <section className={cls("group")} aria-labelledby="capacity-heading">
          <div className={cls("groupHead")}>
            <h2 id="capacity-heading">{copy.web.usage.totals}</h2>
          </div>
          <ul className={cls("cards")}>
            {capacity.map((entry) => (
              <UsageCard key={entry.key} entry={entry} />
            ))}
          </ul>
        </section>
      ) : null}

      <section className={cls("plan")} aria-labelledby="plan-heading">
        <span className={cls("planIcon")} aria-hidden="true">
          <Icon name="shield" size={26} />
        </span>
        <div className={cls("planText")}>
          <h2 id="plan-heading">{fill(copy.web.usage.plan, { name: usage.plan.name })}</h2>
          <p>
            {usage.plan.source === "default"
              ? copy.web.usage.free
              : usage.plan.activatedAt
                ? fill(copy.web.usage.activatedOn, { date: formatDate(usage.plan.activatedAt) })
                : copy.web.usage.assigned}
            {usage.plan.endsAt
              ? ` ${fill(copy.web.usage.endsOn, { date: formatDate(usage.plan.endsAt) })}`
              : ""}
          </p>
        </div>
        <p className={cls("planNote")}>
          <Icon name="alert" size={18} />
          <span>{copy.web.usage.plansNote}</span>
        </p>
      </section>
    </div>
  );
}

/**
 * One limit: the big number, the same in words, and a native <meter> for assistive technology
 * (styled as the bar). Unlimited capabilities show the count without a bar.
 */
function UsageCard({ entry, note }: { entry: Entitlement; note?: string | undefined }) {
  const label = CAPABILITIES[entry.key].label;
  const text = usageLabel(entry.used, entry.limit);
  const limited = entry.limit !== null && entry.limit > 0;
  const limit = entry.limit ?? 0;
  const share = limited ? Math.min(100, Math.round((entry.used / limit) * 100)) : 0;
  const level = entry.overLimit || share >= 90 ? "high" : share >= 70 ? "mid" : "low";
  return (
    <li className={cls("card")}>
      <h3 className={cls("cardTitle")}>
        <span className={cls("disc")} data-level={limited ? level : undefined} aria-hidden="true">
          <Icon name={ICONS[entry.key]} size={22} />
        </span>
        {label}
      </h3>
      <p className={cls("figure")} aria-hidden="true">
        <span className={cls("used")}>{entry.used}</span>
        {limited ? <span className={cls("limit")}>/ {limit}</span> : null}
      </p>
      <span className={cls("text")}>{text}</span>
      {limited ? (
        <>
          <span className={cls("percent")}>
            {fill(copy.web.org.usage.percentUsed, { percent: share })}
          </span>
          <meter
            className={cls("meter")}
            data-level={level}
            min={0}
            max={limit}
            low={limit * 0.7}
            high={limit * 0.9}
            optimum={0}
            value={Math.min(entry.used, limit)}
            aria-label={`${label}: ${text}`}
          />
          <span className={cls("note")}>
            {note ?? fill(copy.web.org.usage.remaining, { count: Math.max(0, limit - entry.used) })}
          </span>
        </>
      ) : note ? (
        <span className={cls("note")}>{note}</span>
      ) : null}
    </li>
  );
}

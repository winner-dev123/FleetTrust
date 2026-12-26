"use client";

import { copy, fill } from "@fleettrust/copy";
import type { IncidentDto } from "@fleettrust/types";
import Link from "next/link";
import { use, useEffect, useState } from "react";

import { Button } from "@/components/button";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { errorMessage } from "@fleettrust/sdk";
import { formatDateTime, formatDistance, titleCase, localizeFixed } from "@fleettrust/types";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { initials } from "../initials";
import styles from "./incident.module.css";

const t = copy.web.app.incident;

const cls = (...names: string[]): string => names.map((name) => styles[name] ?? "").join(" ");

const REFRESH_MS = 15_000;

/** A small circle with a tick, for contacts who responded. */
function TickCircle() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12.5 2.7 2.7L16 9.8" />
    </svg>
  );
}

/** An empty circle, for contacts who were notified but haven't responded. */
function OpenCircle() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
    </svg>
  );
}

/** One alert: who was notified, who responded, offers from providers, and closing it. */
export default function IncidentPage(props: PageProps<"/app/emergency/[id]">) {
  const { id } = use(props.params);
  const { api } = useSession();
  const incident = useLoad(() => api.incident(id), `incident-${id}`);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const { reload } = incident;
  const active = incident.status === "ready" && incident.data.status === "active";

  // While the alert is active, refresh so new responses appear without reloading the page.
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(reload, REFRESH_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, [active, reload]);

  async function close(kind: "resolve" | "cancel") {
    setBusy(true);
    try {
      const updated: IncidentDto =
        kind === "resolve" ? await api.resolveIncident(id) : await api.cancelIncident(id);
      incident.setData(updated);
      setMessage({
        ok: true,
        text: kind === "resolve" ? t.closed : t.cancelled,
      });
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    } finally {
      setBusy(false);
    }
  }

  function updateLocation() {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        api
          .updateIncidentLocation(id, {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracyM: Math.round(position.coords.accuracy),
          })
          .then(
            (updated) => {
              incident.setData(updated);
              setMessage({ ok: true, text: t.locationUpdated });
            },
            (failure: unknown) => {
              setMessage({ ok: false, text: errorMessage(failure) });
            },
          );
      },
      () => {
        setMessage({ ok: false, text: t.locationNotShared });
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  }

  if (incident.status === "loading") return <Loading label={t.loading} />;
  if (incident.status === "error") {
    return <ErrorNotice error={incident.error} onRetry={incident.reload} />;
  }
  const data = incident.data;
  const title = fill(t.title, { category: data.categoryLabel });
  const acknowledged = data.contacts.filter((c) => c.acknowledgedAt !== null);
  const notified = data.contacts.filter((c) => c.notifiedAt !== null);

  return (
    <div className={cls("page")}>
      <header className={cls("header")}>
        <title>{`${title} · FleetTrust`}</title>
        <div>
          <p className={cls("eyebrow")}>
            <Link href="/app/emergency">{copy.web.app.emergency.title}</Link>
            <span aria-hidden="true"> / </span>
            <span>{t.room}</span>
          </p>
          <h1>{title}</h1>
          <p className={cls("raised")}>
            <Badge tone={data.status === "active" ? "danger" : "neutral"}>
              {data.status === "active" ? t.active : titleCase(data.status)}
            </Badge>
            <span>{fill(t.raised, { time: formatDateTime(data.createdAt) })}</span>
          </p>
        </div>
      </header>

      <section className={cls("guidance")} aria-labelledby="guidance-heading">
        <span className={cls("guidanceIcon")} aria-hidden="true">
          <Icon name="alert" size={22} />
        </span>
        <div>
          <h2 id="guidance-heading">{localizeFixed(data.guidance.label)}</h2>
          <p>
            {data.guidance.number ? (
              <>
                {t.call} <a href={`tel:${data.guidance.number}`}>{data.guidance.number}</a>.{" "}
              </>
            ) : null}
            {localizeFixed(data.guidance.text)}
          </p>
          <p className={cls("small")}>{localizeFixed(data.disclaimer)}</p>
        </div>
      </section>

      {message ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}

      <div className={cls("grid")}>
        <section className={cls("card")} aria-labelledby="location-heading">
          <h2 className={cls("cardTitle")} id="location-heading">
            {t.locationTitle}
          </h2>
          {data.location ? (
            <>
              <div className={cls("place")}>
                <span className={cls("pin")} aria-hidden="true">
                  <Icon name="pin" size={22} />
                </span>
                <div>
                  <p className={cls("coords")}>
                    {data.location.lat.toFixed(5)}, {data.location.lng.toFixed(5)}
                  </p>
                  {data.location.accuracyM !== null ? (
                    <p className={cls("muted")}>
                      {fill(t.accuracy, { distance: formatDistance(data.location.accuracyM) })}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className={cls("mapPlate")} aria-hidden="true">
                <span className={cls("mapRing")}>
                  <Icon name="pin" size={26} />
                </span>
              </div>
              {data.locationUpdatedAt ? (
                <p className={cls("muted")}>
                  {fill(t.locationAt, { time: formatDateTime(data.locationUpdatedAt) })}
                </p>
              ) : null}
              {data.status === "active" ? (
                <div>
                  <Button variant="secondary" onClick={updateLocation}>
                    <Icon name="pin" size={18} />
                    {t.updateLocation}
                  </Button>
                </div>
              ) : null}
            </>
          ) : (
            <p className={cls("muted")}>{t.noLocation}</p>
          )}
          {data.note ? (
            <div className={cls("note")}>
              <h3>{t.note}</h3>
              <p>{data.note}</p>
            </div>
          ) : null}
          <p className={cls("foot")}>
            <Icon name="clock" size={18} />
            <span>{fill(t.autoClose, { time: formatDateTime(data.expiresAt) })}</span>
          </p>
        </section>

        <section className={cls("card")} aria-labelledby="contacts-heading">
          <div className={cls("cardHead")}>
            <h2 className={cls("cardTitle")} id="contacts-heading">
              {t.contacts}
            </h2>
            {data.contacts.length > 0 ? (
              <span className={cls("countPill")}>
                {fill(t.notifiedCount, { count: notified.length })}
              </span>
            ) : null}
          </div>
          <p role="status" aria-live="polite" className={cls("muted")}>
            {acknowledged.length === 0
              ? t.noResponse
              : fill(t.responded, { count: acknowledged.length, total: data.contacts.length })}
          </p>
          {data.contacts.length === 0 ? (
            <p className={cls("muted")}>{t.noContacts}</p>
          ) : (
            <ul className={cls("people")}>
              {data.contacts.map((contact) => (
                <li key={contact.userId} className={cls("person")}>
                  <span className={cls("avatar")} aria-hidden="true">
                    {initials(contact.displayName)}
                  </span>
                  <strong className={cls("name")}>{contact.displayName}</strong>
                  {contact.acknowledgedAt ? (
                    <span className={cls("state", "stateGood")}>
                      <TickCircle />
                      {fill(t.respondedAt, { time: formatDateTime(contact.acknowledgedAt) })}
                    </span>
                  ) : contact.notifiedAt ? (
                    <span className={cls("state")}>
                      <OpenCircle />
                      {fill(t.notifiedAt, { time: formatDateTime(contact.notifiedAt) })}
                    </span>
                  ) : (
                    <span className={cls("state", "stateWaiting")}>
                      <Icon name="clock" size={20} />
                      {t.waiting}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {data.conversationId ? (
            <p className={cls("foot")}>
              <Icon name="message" size={18} />
              <Link href={`/app/messages/${data.conversationId}`}>{t.messageContacts}</Link>
            </p>
          ) : null}
        </section>
      </div>

      {data.providerOffers.length > 0 ? (
        <section className={cls("card")} aria-labelledby="offers-heading">
          <h2 className={cls("cardTitle")} id="offers-heading">
            {t.offers}
          </h2>
          <p className={cls("muted")}>{t.offersNote}</p>
          <ul className={cls("people")}>
            {data.providerOffers.map((offer) => (
              <li key={offer.organizationId} className={cls("person")}>
                <span className={cls("avatar")} aria-hidden="true">
                  <Icon name="tow" size={20} />
                </span>
                <span className={cls("offerText")}>
                  <strong>{offer.name}</strong>
                  <span className={cls("muted")}>
                    {[
                      offer.distanceKm !== null ? formatDistance(offer.distanceKm * 1000) : null,
                      formatDateTime(offer.offeredAt),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {offer.message ? <span>{offer.message}</span> : null}
                </span>
                {offer.phone ? (
                  <a className="btn btn--secondary" href={`tel:${offer.phone}`}>
                    {t.call} {offer.phone}
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data.status === "active" ? (
        <section className={cls("actions")} aria-labelledby="close-heading">
          <h2 id="close-heading" className="visually-hidden">
            {t.closeOrUpdate}
          </h2>
          <Button
            large
            busy={busy}
            className={cls("actionButton")}
            onClick={() => void close("resolve")}
          >
            <Icon name="check" size={22} />
            {t.imOk}
          </Button>
          <Button
            variant="secondary"
            large
            busy={busy}
            className={cls("actionButton")}
            onClick={() => void close("cancel")}
          >
            <Icon name="flag" size={20} />
            {t.sentByMistake}
          </Button>
        </section>
      ) : null}

      <p>
        <Link href="/app/emergency">{t.back}</Link>
      </p>
    </div>
  );
}

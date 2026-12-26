"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import {
  CATEGORY_LABELS,
  formatDate,
  formatDateTime,
  INDICATIVE_PRICE_DISCLAIMER,
  localizeFixed,
  type ServiceRequestDto,
  titleCase,
  VEHICLE_TYPE_LABELS,
} from "@fleettrust/types";
import { errorMessage } from "@fleettrust/sdk";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type SubmitEvent, use, useState } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon, type IconName } from "@/components/icon";
import { TrustNote } from "@/components/ui";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { quotesReceived, STATUS_TONES } from "../request-bits";
import styles from "./request.module.css";

const t = copy.web.app.request;

const cls = (name: string): string => styles[name] ?? "";

type Recipient = ServiceRequestDto["recipients"][number];
type Busy = string | null;

/** One request: what was asked, the vehicle and place, quotes side by side, then close it. */
export default function RequestPage(props: PageProps<"/app/requests/[id]">) {
  const { id } = use(props.params);
  const { api } = useSession();
  const router = useRouter();
  const request = useLoad(() => api.serviceRequest(id), `request-${id}`);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [busy, setBusy] = useState<Busy>(null);

  const act = async (key: string, work: () => Promise<void>) => {
    setBusy(key);
    setMessage(null);
    try {
      await work();
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    } finally {
      setBusy(null);
    }
  };

  if (request.status === "loading") return <Loading />;
  if (request.status === "error") {
    return <ErrorNotice error={request.error} onRetry={request.reload} />;
  }
  const data = request.data;
  const title = fill(t.title, { category: CATEGORY_LABELS[data.category] });

  function cancel(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (cancelReason.trim().length < 3) {
      setMessage({ ok: false, text: t.reasonTooShort });
      return;
    }
    void act("cancel", async () => {
      request.setData(await api.cancelServiceRequest(id, cancelReason.trim()));
      setMessage({ ok: true, text: t.cancelled });
    });
  }

  const accept = (recipient: Recipient, quoteId: string) =>
    void act(quoteId, async () => {
      request.setData(await api.acceptQuote(id, quoteId));
      setMessage({ ok: true, text: fill(t.youAccepted, { provider: recipient.providerName }) });
    });

  const openChat = (recipient: Recipient) =>
    void act(`chat-${recipient.id}`, async () => {
      const conversation = await api.openRequestConversation(recipient.id);
      router.push(`/app/messages/${conversation.id}`);
    });

  const received = quotesReceived(data);

  return (
    <>
      <header className={`page-header ${cls("header")}`}>
        <title>{`${title} · FleetTrust`}</title>
        <nav aria-label={copy.web.shell.breadcrumb}>
          <ol className="page-header__crumbs">
            <li>
              <Link href="/app/requests">{copy.web.app.requests.title}</Link>
            </li>
            <li aria-current="page">{title}</li>
          </ol>
        </nav>
        <div className={cls("titleRow")}>
          <h1>{title}</h1>
          <Badge tone={STATUS_TONES[data.status]}>{titleCase(data.status)}</Badge>
        </div>
        <ul className={cls("facts")}>
          <Fact icon="calendar">{fill(t.sentOn, { date: formatDateTime(data.createdAt) })}</Fact>
          {data.status === "open" ? (
            <Fact icon="clock">{fill(t.openUntil, { date: formatDate(data.expiresAt) })}</Fact>
          ) : null}
          <Fact icon="flag">{fill(t.urgency, { urgency: titleCase(data.urgency) })}</Fact>
        </ul>
      </header>

      {message ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}

      <div className={cls("summary")}>
        <section className={cls("box")} aria-labelledby="request-details">
          <h2 className={cls("boxTitle")} id="request-details">
            <Icon name="file" size={20} />
            {t.details}
          </h2>
          <p className={cls("description")}>{data.description}</p>
          <dl className={cls("pairs")}>
            <div>
              <dt>{t.service}</dt>
              <dd>{CATEGORY_LABELS[data.category]}</dd>
            </div>
            {data.neededBy ? (
              <div>
                <dt>{t.neededBy}</dt>
                <dd>{formatDateTime(data.neededBy)}</dd>
              </div>
            ) : null}
          </dl>
        </section>

        <section className={cls("box")} aria-labelledby="request-vehicle">
          <h2 className={cls("boxTitle")} id="request-vehicle">
            <Icon name="car" size={20} />
            {t.vehicle}
          </h2>
          <div className={cls("vehicle")}>
            <span className={cls("vehicleTile")} aria-hidden="true">
              <Icon name="car" size={40} />
            </span>
            <dl className={cls("pairs")}>
              <div>
                <dt>{t.vehicleType}</dt>
                <dd>{VEHICLE_TYPE_LABELS[data.vehicle.vehicleType]}</dd>
              </div>
              {data.vehicle.make || data.vehicle.model || data.vehicle.year ? (
                <div>
                  <dt>{t.makeModel}</dt>
                  <dd>
                    {[
                      data.vehicle.make,
                      data.vehicle.model,
                      data.vehicle.year === null ? null : String(data.vehicle.year),
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  </dd>
                </div>
              ) : null}
              {data.vehicle.registration ? (
                <div>
                  <dt>{t.registration}</dt>
                  <dd>{data.vehicle.registration}</dd>
                </div>
              ) : null}
            </dl>
          </div>
          {data.vehicleId ? (
            <Link className={cls("boxLink")} href={`/app/vehicles/${data.vehicleId}`}>
              {t.openVehicle}
              <Icon name="arrow" size={16} />
            </Link>
          ) : null}
        </section>

        <section className={cls("box")} aria-labelledby="request-location">
          <h2 className={cls("boxTitle")} id="request-location">
            <Icon name="pin" size={20} />
            {t.location}
          </h2>
          <p className={cls("place")}>
            {data.locationNote ? <strong>{data.locationNote}</strong> : null}
            <span>
              {data.location.lat.toFixed(4)}, {data.location.lng.toFixed(4)}
            </span>
          </p>
          <a
            className={`btn btn--secondary ${cls("mapLink")}`}
            href={`https://www.openstreetmap.org/?mlat=${String(data.location.lat)}&mlon=${String(
              data.location.lng,
            )}#map=16/${String(data.location.lat)}/${String(data.location.lng)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t.viewOnMap}
            <span className="visually-hidden"> {t.newTab}</span>
            <Icon name="globe" size={18} />
          </a>
        </section>
      </div>

      {data.agreement ? (
        <Notice tone="success" title={t.quoteAccepted}>
          <p>{fill(t.agreedPrice, { price: data.agreement.priceLabel })}</p>
          <p className="small">{localizeFixed(data.agreement.disclaimer)}</p>
        </Notice>
      ) : null}

      <section className={`panel ${cls("quotes")}`} aria-labelledby="quotes-heading">
        <div className={cls("quotesHead")}>
          <span className={cls("quotesIcon")} aria-hidden="true">
            <Icon name="briefcase" size={22} />
          </span>
          <div>
            <h2 className={cls("quotesTitle")} id="quotes-heading">
              {t.providersAndQuotes}
            </h2>
            <p className={cls("quotesLede")}>{plural(received, t.quotesSummary)}</p>
          </div>
        </div>
        {data.recipients.length === 0 ? (
          <p className="muted">{t.noProviders}</p>
        ) : (
          <ul className={cls("providers")}>
            {data.recipients.map((recipient) => (
              <ProviderCard
                key={recipient.id}
                recipient={recipient}
                requestOpen={data.status === "open"}
                busy={busy}
                onAccept={(quoteId) => {
                  accept(recipient, quoteId);
                }}
                onMessage={() => {
                  openChat(recipient);
                }}
              />
            ))}
          </ul>
        )}
      </section>

      {data.status === "open" || data.status === "accepted" ? (
        <div className={cls("closing")}>
          {data.status === "accepted" ? (
            <section className={cls("box")} aria-labelledby="request-done">
              <h2 className={cls("boxTitle")} id="request-done">
                <Icon name="check" size={20} />
                {t.jobDone}
              </h2>
              <div>
                <Button
                  busy={busy === "complete"}
                  onClick={() =>
                    void act("complete", async () => {
                      request.setData(await api.completeServiceRequest(id));
                      setMessage({ ok: true, text: t.markedCompleted });
                    })
                  }
                >
                  {t.markCompleted}
                </Button>
              </div>
            </section>
          ) : null}
          <section className={cls("box")} aria-labelledby="request-cancel">
            <h2 className={cls("boxTitle")} id="request-cancel">
              <Icon name="flag" size={20} />
              {t.cancelTitle}
            </h2>
            <form className={cls("cancel")} onSubmit={cancel}>
              <TextField
                label={t.reason}
                required
                maxLength={500}
                value={cancelReason}
                onChange={(event) => {
                  setCancelReason(event.target.value);
                }}
              />
              <Button type="submit" variant="secondary" busy={busy === "cancel"}>
                {t.cancelRequest}
              </Button>
            </form>
          </section>
        </div>
      ) : null}

      <TrustNote>{localizeFixed(INDICATIVE_PRICE_DISCLAIMER)}</TrustNote>
    </>
  );
}

function Fact({ icon, children }: { icon: IconName; children: string }) {
  return (
    <li>
      <Icon name={icon} size={18} />
      {children}
    </li>
  );
}

/** A provider that received the request: its quotes, accepting one, and messaging them. */
function ProviderCard({
  recipient,
  requestOpen,
  busy,
  onAccept,
  onMessage,
}: {
  recipient: Recipient;
  requestOpen: boolean;
  busy: Busy;
  onAccept: (quoteId: string) => void;
  onMessage: () => void;
}) {
  const quotes = recipient.quotes.filter(
    (quote) => quote.status === "active" || quote.status === "accepted",
  );
  const accepted = quotes.some((quote) => quote.status === "accepted");
  return (
    <li className={accepted ? `${cls("provider")} ${cls("providerAccepted")}` : cls("provider")}>
      <div className={cls("providerHead")}>
        <span className={cls("initial")} aria-hidden="true">
          {recipient.providerName.trim().charAt(0).toUpperCase()}
        </span>
        <div className={cls("providerName")}>
          <h3>{recipient.providerName}</h3>
          {recipient.providerSlug ? (
            <Link href={`/providers/${recipient.providerSlug}`}>
              {t.viewProfile}
              <span className="visually-hidden">: {recipient.providerName}</span>
            </Link>
          ) : null}
        </div>
        <Badge tone={accepted ? "verified" : "neutral"}>
          {accepted ? t.accepted : titleCase(recipient.status)}
        </Badge>
      </div>

      {quotes.length === 0 ? (
        <p className={cls("waiting")}>{t.noQuoteYet}</p>
      ) : (
        quotes.map((quote) => (
          <div key={quote.id} className={cls("quote")}>
            {quote.message ? <p className={cls("quoteMessage")}>{quote.message}</p> : null}
            <ul className={cls("quoteFacts")}>
              <li>
                <Icon name="calendar" size={16} />
                {fill(t.validUntil, { date: formatDate(quote.validUntil) })}
              </li>
              {quote.availableFrom ? (
                <li>
                  <Icon name="clock" size={16} />
                  {fill(t.canStart, { time: formatDateTime(quote.availableFrom) })}
                </li>
              ) : null}
            </ul>
            <div className={cls("price")}>
              <span className={cls("priceLabel")}>{t.indicativePrice}</span>
              <strong className={cls("priceValue")}>{quote.price.label}</strong>
            </div>
            <p className={cls("warning")}>
              <Icon name="shield" size={16} />
              <span>{localizeFixed(quote.scamWarning)}</span>
            </p>
            {requestOpen && quote.status === "active" ? (
              <Button
                block
                busy={busy === quote.id}
                onClick={() => {
                  onAccept(quote.id);
                }}
              >
                {t.acceptQuote}
              </Button>
            ) : null}
          </div>
        ))
      )}

      <Button
        variant="secondary"
        block
        className={cls("messageButton")}
        busy={busy === `chat-${recipient.id}`}
        onClick={onMessage}
      >
        <Icon name="message" size={18} />
        {fill(t.messageProvider, { provider: recipient.providerName })}
      </Button>
    </li>
  );
}

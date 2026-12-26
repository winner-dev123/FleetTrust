"use client";

import { copy, fill } from "@fleettrust/copy";
import {
  CATEGORY_LABELS,
  formatDate,
  formatDistance,
  titleCase,
  VEHICLE_TYPE_LABELS,
} from "@fleettrust/types";
import { useRouter } from "next/navigation";
import { type SubmitEvent, use, useState } from "react";

import { Button } from "@/components/button";
import { TextArea } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { PriceFields } from "@/components/price-fields";
import { errorMessage } from "@fleettrust/sdk";
import { EMPTY_PRICE, priceFromDraft } from "@/lib/price";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { CloseIcon, pcls, SectionCard } from "../../org-ui";
import { statusLabel, timeOf, vehicleIcon, vehicleLabel } from "../inquiry-format";

const t = copy.web.org.inquiry;
const vehicleText = copy.web.vehicles;

/** One inquiry: the customer's request and sending an indicative quote. */
export default function InquiryPage(props: PageProps<"/app/o/[orgId]/inquiries/[recipientId]">) {
  const { orgId, recipientId } = use(props.params);
  const { api } = useSession();
  const router = useRouter();
  const inquiry = useLoad(() => api.inquiry(orgId, recipientId), `inquiry-${recipientId}`);
  const [price, setPrice] = useState(EMPTY_PRICE);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function quote(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = priceFromDraft(price);
    if (!parsed.ok) {
      setMessage({ ok: false, text: parsed.error });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      inquiry.setData(
        await api.submitQuote(orgId, recipientId, {
          price: parsed.price,
          message: note.trim() || null,
        }),
      );
      setMessage({ ok: true, text: t.quoteSent });
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    } finally {
      setBusy(false);
    }
  }

  if (inquiry.status === "loading") return <Loading />;
  if (inquiry.status === "error") {
    return <ErrorNotice error={inquiry.error} onRetry={inquiry.reload} />;
  }
  const data = inquiry.data;
  const open =
    data.status === "open" && ["pending", "viewed", "quoted"].includes(data.recipientStatus);
  const listHref = `/app/o/${orgId}/inquiries`;
  const title = fill(t.title, { category: CATEGORY_LABELS[data.category] });
  const vehicle = data.vehicle;

  return (
    <>
      <PageHeader
        crumbs={[{ href: listHref, label: copy.web.org.inquiries.title }, { label: title }]}
        title={title}
        description={
          <span className={pcls("headerMeta")}>
            <span>
              <Icon name="calendar" size={18} />
              {fill(t.received, {
                date: formatDate(data.createdAt),
                time: timeOf(data.createdAt),
              })}
            </span>
            <span>
              <Icon name="clock" size={18} />
              {fill(t.description, { date: formatDate(data.expiresAt) })}
            </span>
            <Badge tone={open ? "caution" : "neutral"}>{statusLabel(data.recipientStatus)}</Badge>
          </span>
        }
      />
      {message ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}

      <div className={pcls("triple")}>
        <SectionCard id="inquiry-request" icon="file" title={t.request}>
          <p className={pcls("bodyText")}>{data.description}</p>
          <dl className={pcls("facts", "factsDivided")}>
            <div>
              <dt>{t.category}</dt>
              <dd>{CATEGORY_LABELS[data.category]}</dd>
            </div>
            <div>
              <dt>{t.urgency}</dt>
              <dd>{titleCase(data.urgency)}</dd>
            </div>
            {data.neededBy ? (
              <div>
                <dt>{t.neededBy}</dt>
                <dd>{formatDate(data.neededBy)}</dd>
              </div>
            ) : null}
          </dl>
        </SectionCard>

        <SectionCard id="inquiry-vehicle" icon="car" title={t.vehicle}>
          <div className={pcls("vehicleBox")}>
            <span className={pcls("vehicleTile")} aria-hidden="true">
              <Icon name={vehicleIcon(vehicle)} size={48} />
            </span>
            <dl className={pcls("facts")}>
              <div className={pcls("factWide")}>
                <dt className="visually-hidden">{t.vehicle}</dt>
                <dd className={pcls("factStrong")}>{vehicleLabel(vehicle)}</dd>
              </div>
              <div>
                <dt>{vehicleText.type}</dt>
                <dd>{VEHICLE_TYPE_LABELS[vehicle.vehicleType]}</dd>
              </div>
              {vehicle.registration ? (
                <div>
                  <dt>{vehicleText.registration}</dt>
                  <dd>{vehicle.registration}</dd>
                </div>
              ) : null}
            </dl>
          </div>
        </SectionCard>

        <SectionCard id="inquiry-location" icon="pin" title={t.location}>
          {data.distanceKm !== null ? (
            <p className={pcls("bigFact")}>
              {fill(data.location.approximate ? t.distanceApproximate : t.distance, {
                distance: formatDistance(data.distanceKm * 1000),
              })}
            </p>
          ) : null}
          {data.location.approximate ? (
            <p className={pcls("muted")}>{t.exactLater}</p>
          ) : data.locationNote ? (
            <p className={pcls("bodyText")}>{fill(t.locationNote, { note: data.locationNote })}</p>
          ) : null}
        </SectionCard>
      </div>

      {data.referredBy ? (
        <Notice title={fill(t.referredBy, { name: data.referredBy.name })}>
          <p className="small">
            {data.referredBy.relationshipLabel}
            {data.referredBy.relationshipDetails ? `: ${data.referredBy.relationshipDetails}` : ""}
          </p>
        </Notice>
      ) : null}

      {data.quotes.length > 0 ? (
        <SectionCard id="inquiry-quotes" icon="check" title={t.yourQuotes}>
          <ul className={pcls("quoteGrid")}>
            {data.quotes.map((sent) => (
              <li key={sent.id} className={pcls("quoteCard")}>
                <span className={pcls("quoteHead")}>
                  <span className={pcls("priceLabel")}>{copy.web.price.legend}</span>
                  <Badge tone={sent.status === "accepted" ? "verified" : "neutral"}>
                    {titleCase(sent.status)}
                  </Badge>
                </span>
                <strong className={pcls("quotePrice")}>{sent.price.label}</strong>
                <span className={pcls("muted")}>
                  {fill(t.validUntil, { date: formatDate(sent.validUntil) })}
                </span>
                {sent.message ? <p className={pcls("bodyText")}>{sent.message}</p> : null}
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}

      {open ? (
        <SectionCard id="inquiry-send" icon="file" title={t.sendQuote} lead={t.depositWarning}>
          <form className={pcls("formStack")} onSubmit={(event) => void quote(event)} noValidate>
            <PriceFields value={price} onChange={setPrice} />
            <TextArea
              label={t.messageLabel}
              maxLength={2000}
              rows={4}
              value={note}
              onChange={(event) => {
                setNote(event.target.value);
              }}
            />
            <div className={pcls("actionsRow")}>
              <Button type="submit" busy={busy}>
                {t.send}
                <Icon name="arrow" size={18} />
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  void api.declineInquiry(orgId, recipientId).then(
                    () => {
                      router.push(listHref);
                    },
                    (failure: unknown) => {
                      setMessage({ ok: false, text: errorMessage(failure) });
                    },
                  )
                }
              >
                <CloseIcon size={18} />
                {t.decline}
              </Button>
            </div>
          </form>
        </SectionCard>
      ) : null}
    </>
  );
}

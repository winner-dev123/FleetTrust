"use client";

import { copy, fill } from "@fleettrust/copy";
import {
  CATEGORY_LABELS,
  formatDate,
  formatDistance,
  type InquiryDto,
  RECIPIENT_STATUSES,
  titleCase,
  VEHICLE_TYPE_LABELS,
} from "@fleettrust/types";
import Link from "next/link";
import { use, useState } from "react";

import { Button, ButtonLink } from "@/components/button";
import { SelectField, TextField } from "@/components/field";
import { ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { EmptyBox } from "@/components/ui";
import { errorMessage } from "@fleettrust/sdk";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { CloseIcon, pcls } from "../org-ui";
import {
  type RecipientStatus,
  statusLabel,
  timeOf,
  vehicleIcon,
  vehicleLabel,
} from "./inquiry-format";

const t = copy.web.org.inquiries;

/** Still waiting for this provider: a quote or a decline is possible. */
const OPEN = new Set<RecipientStatus>(["pending", "viewed", "quoted"]);

/** Quote requests sent to this provider (branch-scoped staff see their branch only). */
export default function InquiriesPage(props: PageProps<"/app/o/[orgId]/inquiries">) {
  const { orgId } = use(props.params);
  const { api } = useSession();
  const inquiries = useLoad(() => api.inquiries(orgId), `inquiries-${orgId}`);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<RecipientStatus | "all">("all");
  const [order, setOrder] = useState<"newest" | "oldest">("newest");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const all = inquiries.status === "ready" ? inquiries.data : [];
  const needle = query.trim().toLowerCase();
  const shown = all
    .filter(
      (inquiry) =>
        (status === "all" || inquiry.recipientStatus === status) &&
        (needle === "" ||
          `${inquiry.description} ${CATEGORY_LABELS[inquiry.category]} ${vehicleLabel(inquiry.vehicle)} ${VEHICLE_TYPE_LABELS[inquiry.vehicle.vehicleType]}`
            .toLowerCase()
            .includes(needle)),
    )
    .sort((a, b) =>
      order === "newest"
        ? b.createdAt.localeCompare(a.createdAt)
        : a.createdAt.localeCompare(b.createdAt),
    );

  async function decline(inquiry: InquiryDto) {
    setMessage(null);
    try {
      const updated = await api.declineInquiry(orgId, inquiry.recipientId);
      inquiries.setData(
        all.map((entry) => (entry.recipientId === inquiry.recipientId ? updated : entry)),
      );
      setMessage({ ok: true, text: t.declined });
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    }
  }

  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      {message ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}
      {inquiries.status === "loading" ? <Loading /> : null}
      {inquiries.status === "error" ? (
        <ErrorNotice error={inquiries.error} onRetry={inquiries.reload} />
      ) : null}
      {inquiries.status === "ready" ? (
        all.length === 0 ? (
          <EmptyBox icon="inbox">
            <p>
              <strong>{t.emptyTitle}</strong>
            </p>
            <p>{t.emptyBody}</p>
          </EmptyBox>
        ) : (
          <>
            <div className={pcls("filterBar")} role="group" aria-label={t.filters}>
              <div className={pcls("search")}>
                <TextField
                  label={t.search}
                  type="search"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                  }}
                />
              </div>
              <SelectField
                label={t.status}
                value={status}
                onChange={(event) => {
                  setStatus(
                    RECIPIENT_STATUSES.find((value) => value === event.target.value) ?? "all",
                  );
                }}
                options={[
                  { value: "all", label: t.allStatuses },
                  ...RECIPIENT_STATUSES.map((value) => ({ value, label: statusLabel(value) })),
                ]}
              />
              <SelectField
                label={t.sort}
                value={order}
                onChange={(event) => {
                  setOrder(event.target.value === "oldest" ? "oldest" : "newest");
                }}
                options={[
                  { value: "newest", label: t.newest },
                  { value: "oldest", label: t.oldest },
                ]}
              />
            </div>

            {shown.length === 0 ? (
              <EmptyBox icon="search">
                <p>{t.noMatch}</p>
              </EmptyBox>
            ) : (
              <ul className={pcls("inquiryList")} aria-label={t.title}>
                {shown.map((inquiry) => {
                  const href = `/app/o/${orgId}/inquiries/${inquiry.recipientId}`;
                  const vehicle = vehicleLabel(inquiry.vehicle);
                  const open = inquiry.status === "open" && OPEN.has(inquiry.recipientStatus);
                  return (
                    <li key={inquiry.recipientId} className={pcls("inquiryRow")}>
                      <span className={pcls("thumb")}>
                        <span className={pcls("thumbPill")} data-status={inquiry.recipientStatus}>
                          {statusLabel(inquiry.recipientStatus)}
                        </span>
                        <span className={pcls("thumbIcon")} aria-hidden="true">
                          <Icon name={vehicleIcon(inquiry.vehicle)} size={40} />
                        </span>
                      </span>
                      <div className={pcls("inquiryMain")}>
                        <h2 className={pcls("inquiryTitle")}>
                          <Link href={href}>
                            {CATEGORY_LABELS[inquiry.category]}: {vehicle}
                          </Link>
                        </h2>
                        <p className={pcls("inquiryText")}>
                          {inquiry.description.slice(0, 110)}
                          {inquiry.description.length > 110 ? "…" : ""}
                        </p>
                        <p className={pcls("metaLine")}>
                          {inquiry.distanceKm !== null ? (
                            <span>
                              <Icon name="pin" size={18} />
                              {fill(
                                inquiry.location.approximate ? t.distanceApproximate : t.distance,
                                { distance: formatDistance(inquiry.distanceKm * 1000) },
                              )}
                            </span>
                          ) : null}
                          <span>
                            <Icon name="calendar" size={18} />
                            {formatDate(inquiry.createdAt)}
                          </span>
                          <span>
                            <Icon name="clock" size={18} />
                            {timeOf(inquiry.createdAt)}
                          </span>
                          <span>
                            <Icon name="alert" size={18} />
                            {titleCase(inquiry.urgency)}
                          </span>
                        </p>
                      </div>
                      <div className={pcls("inquiryActions")}>
                        {open && inquiry.recipientStatus !== "quoted" ? (
                          <>
                            <ButtonLink href={href}>
                              <Icon name="file" size={18} />
                              {t.quote}
                              <span className="visually-hidden">: {vehicle}</span>
                            </ButtonLink>
                            <Button variant="secondary" onClick={() => void decline(inquiry)}>
                              <CloseIcon size={18} />
                              {copy.web.org.inquiry.decline}
                              <span className="visually-hidden">: {vehicle}</span>
                            </Button>
                          </>
                        ) : (
                          <Link className={pcls("donePill")} href={href}>
                            <Icon name="check" size={18} />
                            {statusLabel(inquiry.recipientStatus)}
                            <span className="visually-hidden">: {vehicle}</span>
                          </Link>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className={pcls("listFoot")}>
              {fill(t.showing, { count: shown.length, total: all.length })}
            </p>
          </>
        )
      ) : null}
    </>
  );
}

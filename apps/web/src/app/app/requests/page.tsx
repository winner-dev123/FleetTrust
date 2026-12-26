"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import {
  CATEGORY_LABELS,
  formatDate,
  localizeFixed,
  PAYMENT_DISCLAIMER,
  REQUEST_STATUSES,
  type ServiceRequestDto,
  titleCase,
} from "@fleettrust/types";
import Link from "next/link";
import { useState } from "react";

import { ButtonLink } from "@/components/button";
import { Badge, EmptyState, ErrorNotice, Loading } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { EmptyBox, TrustNote } from "@/components/ui";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { CATEGORY_ICONS, quotesReceived, requestVehicle, STATUS_TONES } from "./request-bits";
import styles from "./requests.module.css";

const t = copy.web.app.requests;

const cls = (name: string): string => styles[name] ?? "";

type Filter = "all" | ServiceRequestDto["status"];

/** Your service requests as cards: what was asked, for which vehicle, its status and the quotes in. */
export default function RequestsPage() {
  const { api } = useSession();
  const requests = useLoad(() => api.serviceRequests(), "requests");
  const [filter, setFilter] = useState<Filter>("all");

  return (
    <>
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          <ButtonLink href="/app/requests/new">
            <Icon name="plus" size={18} />
            {t.newRequest}
          </ButtonLink>
        }
      />
      {requests.status === "loading" ? <Loading /> : null}
      {requests.status === "error" ? (
        <ErrorNotice error={requests.error} onRetry={requests.reload} />
      ) : null}
      {requests.status === "ready" ? (
        requests.data.length === 0 ? (
          <EmptyState icon="wrench" title={t.emptyTitle}>
            <p>{t.emptyBody}</p>
            <ButtonLink href="/app/requests/new">{t.requestQuote}</ButtonLink>
          </EmptyState>
        ) : (
          <RequestCards
            requests={requests.data}
            filter={filter}
            onFilter={(next) => {
              setFilter(next);
            }}
          />
        )
      ) : null}
      <TrustNote>{localizeFixed(PAYMENT_DISCLAIMER)}</TrustNote>
    </>
  );
}

function RequestCards({
  requests,
  filter,
  onFilter,
}: {
  requests: readonly ServiceRequestDto[];
  filter: Filter;
  onFilter: (filter: Filter) => void;
}) {
  const shown =
    filter === "all" ? requests : requests.filter((request) => request.status === filter);
  return (
    <section className={cls("list")} aria-label={t.title}>
      <div className={cls("toolbar")}>
        <p className={cls("count")} role="status">
          {plural(shown.length, t.count)}
        </p>
        <label className={cls("select")}>
          <span className="visually-hidden">{t.filterLabel}</span>
          <select
            className="input"
            value={filter}
            onChange={(event) => {
              onFilter(REQUEST_STATUSES.find((s) => s === event.target.value) ?? "all");
            }}
          >
            <option value="all">{t.filterAll}</option>
            {REQUEST_STATUSES.map((status) => (
              <option key={status} value={status}>
                {titleCase(status)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {shown.length === 0 ? (
        <EmptyBox icon="search">
          <p>{t.noMatch}</p>
        </EmptyBox>
      ) : (
        <ul className={cls("cards")}>
          {shown.map((request) => (
            <RequestCard key={request.id} request={request} />
          ))}
        </ul>
      )}
    </section>
  );
}

function RequestCard({ request }: { request: ServiceRequestDto }) {
  const quotes = quotesReceived(request);
  return (
    <li>
      <Link className={cls("card")} href={`/app/requests/${request.id}`}>
        <span className={cls("disc")} aria-hidden="true">
          <Icon name={CATEGORY_ICONS[request.category]} size={28} />
        </span>
        <div className={cls("body")}>
          <h2 className={cls("title")}>{CATEGORY_LABELS[request.category]}</h2>
          <span className={cls("description")}>{request.description}</span>
          <span className={cls("meta")}>
            {requestVehicle(request.vehicle)}
            <span aria-hidden="true"> · </span>
            {fill(t.sentOn, { date: formatDate(request.createdAt) })}
          </span>
          <span>
            <Badge tone={STATUS_TONES[request.status]}>{titleCase(request.status)}</Badge>
          </span>
        </div>
        <span className={cls("quotes")}>
          <span className={cls("quotesLabel")}>{t.quotes}</span>
          <span className={quotes > 0 ? cls("quotesValue") : cls("quotesNone")}>{quotes}</span>
          <span className={cls("quotesLabel")}>{t.received}</span>
        </span>
        <span className={cls("chevron")} aria-hidden="true">
          <Icon name="next" size={20} />
        </span>
      </Link>
    </li>
  );
}

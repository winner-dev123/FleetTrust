"use client";

import { copy, fill } from "@fleettrust/copy";
import {
  FLEET_INCIDENT_KINDS,
  FLEET_INCIDENT_SEVERITIES,
  FLEET_INCIDENT_STATUSES,
} from "@fleettrust/types";
import Link from "next/link";
import { type SubmitEvent, use, useState } from "react";

import { Button, ButtonLink } from "@/components/button";
import { SelectField, TextArea, TextField } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { EmptyBox } from "@/components/ui";
import { vehicleName } from "@/components/vehicle-list";
import { errorMessage } from "@fleettrust/sdk";
import { formatDate, titleCase } from "@fleettrust/types";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { pcls, SectionCard } from "../org-ui";
import { timeOf } from "../inquiries/inquiry-format";

const t = copy.web.org.incidents;

type Kind = (typeof FLEET_INCIDENT_KINDS)[number];
type Severity = (typeof FLEET_INCIDENT_SEVERITIES)[number];
type Status = (typeof FLEET_INCIDENT_STATUSES)[number];

const PAGE_SIZE = 10;

/** Fleet incident log (breakdowns, accidents, damage). Not the personal emergency alert. */
export default function FleetIncidentsPage(props: PageProps<"/app/o/[orgId]/incidents">) {
  const { orgId } = use(props.params);
  const { api } = useSession();
  const data = useLoad(async () => {
    const [incidents, vehicles] = await Promise.all([
      api.fleetIncidents(orgId),
      api.fleetVehicles(orgId).catch(() => []),
    ]);
    return { incidents, vehicles };
  }, `fleet-incidents-${orgId}`);
  const [vehicleId, setVehicleId] = useState("");
  const [kind, setKind] = useState<Kind>("breakdown");
  const [severity, setSeverity] = useState<Severity>("medium");
  const [where, setWhere] = useState("");
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status | "all">("all");
  const [page, setPage] = useState(1);

  async function report(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!vehicleId) {
      setMessage({ ok: false, text: t.chooseVehicle });
      return;
    }
    if (description.trim().length < 5) {
      setMessage({ ok: false, text: t.describeTooShort });
      return;
    }
    try {
      await api.reportFleetIncident(orgId, {
        vehicleId,
        kind,
        severity,
        occurredAt: new Date().toISOString(),
        location: where.trim() || null,
        description: description.trim(),
      });
      setDescription("");
      setWhere("");
      setMessage({ ok: true, text: t.recorded });
      data.reload();
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    }
  }

  const all = data.status === "ready" ? data.data.incidents : [];
  const needle = query.trim().toLowerCase();
  const filtered = all.filter(
    (incident) =>
      (status === "all" || incident.status === status) &&
      (needle === "" ||
        [
          incident.vehicle.name,
          titleCase(incident.kind),
          incident.description,
          incident.location,
          incident.reportedBy.name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(needle)),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const from = (current - 1) * PAGE_SIZE;
  const shown = filtered.slice(from, from + PAGE_SIZE);

  return (
    <>
      <PageHeader
        title={t.title}
        description={t.lede}
        actions={
          <ButtonLink variant="secondary" href="#record-incident">
            <Icon name="plus" size={18} />
            {t.record}
          </ButtonLink>
        }
      />
      <Notice tone="caution">
        <p>
          <strong>{t.description}</strong>{" "}
          <Link href="/app/emergency">{copy.web.nav.emergency}</Link>
        </p>
      </Notice>
      {data.status === "loading" ? <Loading /> : null}
      {data.status === "error" ? <ErrorNotice error={data.error} onRetry={data.reload} /> : null}
      {data.status === "ready" ? (
        <>
          <section className={pcls("section", "tableCard")} aria-labelledby="incidents-log">
            <h2 id="incidents-log" className="visually-hidden">
              {t.log}
            </h2>
            {all.length === 0 ? (
              <EmptyBox icon="flag">
                <p>{t.empty}</p>
              </EmptyBox>
            ) : (
              <>
                <div className={pcls("tableToolbar")}>
                  <p className={pcls("toolbarCount")} aria-live="polite">
                    {filtered.length === 0
                      ? t.noMatch
                      : fill(t.showing, {
                          from: from + 1,
                          to: from + shown.length,
                          total: filtered.length,
                        })}
                  </p>
                  <div className={pcls("search")}>
                    <TextField
                      label={t.search}
                      type="search"
                      value={query}
                      onChange={(event) => {
                        setQuery(event.target.value);
                        setPage(1);
                      }}
                    />
                  </div>
                  <SelectField
                    label={t.statusLabel}
                    value={status}
                    onChange={(event) => {
                      setStatus(
                        FLEET_INCIDENT_STATUSES.find((value) => value === event.target.value) ??
                          "all",
                      );
                      setPage(1);
                    }}
                    options={[
                      { value: "all", label: t.allStatuses },
                      ...FLEET_INCIDENT_STATUSES.map((value) => ({
                        value,
                        label: titleCase(value),
                      })),
                    ]}
                  />
                </div>
                {shown.length > 0 ? (
                  <div className={pcls("flatTable")}>
                    <div className="table-wrap" tabIndex={0} role="region" aria-label={t.log}>
                      <table className="table">
                        <caption className="visually-hidden">{t.log}</caption>
                        <thead>
                          <tr>
                            <th scope="col">{t.dateReported}</th>
                            <th scope="col">{t.vehicle}</th>
                            <th scope="col">{t.whatHappened}</th>
                            <th scope="col">{t.reportedByColumn}</th>
                            <th scope="col">{t.statusLabel}</th>
                            <th scope="col">{t.severityLabel}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {shown.map((incident) => (
                            <tr key={incident.id}>
                              <td className={pcls("cellStack")}>
                                <strong>{formatDate(incident.occurredAt)}</strong>
                                <span>{timeOf(incident.occurredAt)}</span>
                              </td>
                              <td>
                                <span className={pcls("vehicleCell")}>
                                  <span className={pcls("vehicleThumb")} aria-hidden="true">
                                    <Icon name="car" size={22} />
                                  </span>
                                  <span className={pcls("cellStack")}>
                                    <strong>{incident.vehicle.name}</strong>
                                    {incident.location ? <span>{incident.location}</span> : null}
                                  </span>
                                </span>
                              </td>
                              <td className={pcls("cellStack", "cellWide")}>
                                <strong>{titleCase(incident.kind)}</strong>
                                <span>{incident.description}</span>
                              </td>
                              <td>{incident.reportedBy.name}</td>
                              <td>
                                <Badge tone={incident.status === "open" ? "caution" : "verified"}>
                                  {titleCase(incident.status)}
                                </Badge>
                              </td>
                              <td>
                                <span
                                  className={pcls("severity")}
                                  data-severity={incident.severity}
                                >
                                  <span className={pcls("severityDot")} aria-hidden="true" />
                                  {titleCase(incident.severity)}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}
                {pages > 1 ? (
                  <nav className={pcls("pagination")} aria-label={t.pages}>
                    <button
                      type="button"
                      className={pcls("pageButton")}
                      disabled={current === 1}
                      onClick={() => {
                        setPage(current - 1);
                      }}
                    >
                      <span aria-hidden="true">‹</span>
                      <span className="visually-hidden">{t.previous}</span>
                    </button>
                    {Array.from({ length: pages }, (_, index) => index + 1).map((number) => (
                      <button
                        key={number}
                        type="button"
                        className={pcls("pageButton")}
                        aria-current={number === current ? "page" : undefined}
                        onClick={() => {
                          setPage(number);
                        }}
                      >
                        <span className="visually-hidden">{t.page} </span>
                        {number}
                      </button>
                    ))}
                    <button
                      type="button"
                      className={pcls("pageButton")}
                      disabled={current === pages}
                      onClick={() => {
                        setPage(current + 1);
                      }}
                    >
                      <span aria-hidden="true">›</span>
                      <span className="visually-hidden">{t.next}</span>
                    </button>
                  </nav>
                ) : null}
              </>
            )}
          </section>

          <div id="record-incident" className={pcls("anchor")}>
            <SectionCard id="incidents-record" icon="flag" title={t.record} lead={t.recordLead}>
              <form
                className={pcls("formStack")}
                onSubmit={(event) => void report(event)}
                noValidate
              >
                <div className={pcls("formGrid", "formGrid4")}>
                  <SelectField
                    label={t.vehicle}
                    required
                    value={vehicleId}
                    onChange={(event) => {
                      setVehicleId(event.target.value);
                    }}
                    options={[
                      { value: "", label: t.vehiclePlaceholder },
                      ...data.data.vehicles.map((vehicle) => ({
                        value: vehicle.id,
                        label: vehicleName(vehicle),
                      })),
                    ]}
                  />
                  <SelectField
                    label={t.whatHappened}
                    required
                    value={kind}
                    onChange={(event) => {
                      setKind(
                        FLEET_INCIDENT_KINDS.find((k) => k === event.target.value) ?? "breakdown",
                      );
                    }}
                    options={FLEET_INCIDENT_KINDS.map((value) => ({
                      value,
                      label: titleCase(value),
                    }))}
                  />
                  <SelectField
                    label={t.severityLabel}
                    required
                    value={severity}
                    onChange={(event) => {
                      setSeverity(
                        FLEET_INCIDENT_SEVERITIES.find((s) => s === event.target.value) ?? "medium",
                      );
                    }}
                    options={FLEET_INCIDENT_SEVERITIES.map((value) => ({
                      value,
                      label: titleCase(value),
                    }))}
                  />
                  <TextField
                    label={t.where}
                    maxLength={200}
                    value={where}
                    onChange={(event) => {
                      setWhere(event.target.value);
                    }}
                  />
                </div>
                <TextArea
                  label={t.descriptionLabel}
                  required
                  rows={4}
                  maxLength={2000}
                  value={description}
                  onChange={(event) => {
                    setDescription(event.target.value);
                  }}
                />
                {message ? (
                  <Notice tone={message.ok ? "success" : "danger"} live="polite">
                    <p>{message.text}</p>
                  </Notice>
                ) : null}
                <div>
                  <Button type="submit">{t.submit}</Button>
                </div>
              </form>
            </SectionCard>
          </div>
        </>
      ) : null}
    </>
  );
}

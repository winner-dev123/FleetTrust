"use client";

import { copy, fill } from "@fleettrust/copy";
import type { FleetDashboardDto, MyOrganization } from "@fleettrust/types";
import Link from "next/link";

import { ButtonLink } from "@/components/button";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon, type IconName } from "@/components/icon";
import { formatDate, localizeFixed, titleCase } from "@fleettrust/types";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { cls, OrgHero, Panel, Shortcuts } from "./org-dashboard";

const t = copy.web.org.fleet;

interface Kpi {
  icon: IconName;
  title: string;
  value: number;
  label: string;
  note: string;
  /** Where the tile leads; service requests have no fleet page yet, so that tile is not a link. */
  href?: string;
  /** "attention" when the main number needs action, "urgent" for open high-severity incidents. */
  tone?: "attention" | "urgent";
}

/** Fleet command centre: the numbers that need attention, then maintenance, incidents, spending. */
export function FleetOverview({ membership }: { membership: MyOrganization }) {
  const { api } = useSession();
  const orgId = membership.organization.id;
  const base = `/app/o/${orgId}`;
  const dashboard = useLoad(() => api.fleetDashboard(orgId), `fleet-${orgId}`);
  const canManageVehicles = membership.permissions.includes("vehicles.manage");
  const vehiclesHref = canManageVehicles ? `${base}/vehicles` : base;

  return (
    <>
      <OrgHero
        kicker={t.kicker}
        title={membership.organization.name}
        meta={
          dashboard.status === "ready" ? (
            <span>
              {fill(t.window, {
                days: dashboard.data.window.days,
                from: formatDate(dashboard.data.window.from),
                to: formatDate(dashboard.data.window.to),
              })}
              {dashboard.data.branchId ? ` · ${t.branchOnly}` : ""}
            </span>
          ) : (
            <span>{t.description}</span>
          )
        }
        actions={
          canManageVehicles ? (
            <ButtonLink href={`${base}/vehicles`}>{t.vehiclesAction}</ButtonLink>
          ) : null
        }
      />
      {dashboard.status === "loading" ? <Loading /> : null}
      {dashboard.status === "error" ? (
        <ErrorNotice error={dashboard.error} onRetry={dashboard.reload} />
      ) : null}
      {dashboard.status === "ready" ? (
        <Overview data={dashboard.data} base={base} vehiclesHref={vehiclesHref} />
      ) : null}
      <Shortcuts membership={membership} title={t.shortcuts} />
    </>
  );
}

function Overview({
  data,
  base,
  vehiclesHref,
}: {
  data: FleetDashboardDto;
  base: string;
  vehiclesHref: string;
}) {
  const kpis: Kpi[] = [
    {
      icon: "car",
      title: t.vehicles,
      value: data.vehicles.active,
      label: t.vehiclesActive,
      note: `${String(data.vehicles.withDriver)} ${t.vehiclesWithDriver}`,
      href: vehiclesHref,
    },
    {
      icon: "wrench",
      title: t.maintenance,
      value: data.maintenance.overdue,
      label: t.overdue,
      note: `${String(data.maintenance.dueSoon)} ${t.dueSoon}`,
      href: vehiclesHref,
      ...(data.maintenance.overdue > 0 ? { tone: "attention" as const } : {}),
    },
    {
      icon: "shield",
      title: t.documents,
      value: data.documents.expired,
      label: t.expired,
      note: `${String(data.documents.expiringWithin30Days)} ${t.expiringSoon}`,
      href: vehiclesHref,
      ...(data.documents.expired > 0 ? { tone: "attention" as const } : {}),
    },
    {
      icon: "alert",
      title: t.incidents,
      value: data.incidents.open,
      label: t.incidentsOpen,
      note: `${String(data.incidents.highSeverityOpen)} ${t.incidentsHigh}`,
      href: `${base}/incidents`,
      ...(data.incidents.highSeverityOpen > 0
        ? { tone: "urgent" as const }
        : data.incidents.open > 0
          ? { tone: "attention" as const }
          : {}),
    },
    {
      icon: "tools",
      title: t.requests,
      value: data.serviceRequests.open,
      label: t.requestsOpen,
      note: `${String(data.serviceRequests.accepted)} ${t.requestsAccepted}`,
    },
  ];

  return (
    <>
      <section aria-labelledby="fleet-kpis">
        <h2 id="fleet-kpis" className="visually-hidden">
          {t.description}
        </h2>
        <ul className={cls("kpis")}>
          {kpis.map((kpi) => {
            const body = (
              <>
                <span className={cls("kpiHead")}>
                  <span className={cls("kpiIcon")}>
                    <Icon name={kpi.icon} size={18} />
                  </span>
                  {kpi.title}
                </span>
                <span className={cls("kpiValue")}>
                  {kpi.value} <span className={cls("kpiLabel")}>{kpi.label}</span>
                </span>
                <span className={cls("kpiNote")}>{kpi.note}</span>
              </>
            );
            return (
              <li key={kpi.title}>
                {kpi.href ? (
                  <Link className={cls("kpi")} href={kpi.href} data-tone={kpi.tone}>
                    {body}
                  </Link>
                ) : (
                  <div className={cls("kpi")} data-tone={kpi.tone}>
                    {body}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <div className={cls("columns")}>
        <Panel id="fleet-health" icon="wrench" title={t.health}>
          <MaintenanceHealth maintenance={data.maintenance} />
        </Panel>
        <Panel
          id="fleet-incidents"
          icon="alert"
          title={t.byKind}
          link={{ href: `${base}/incidents`, label: t.seeIncidents }}
        >
          <IncidentKinds incidents={data.incidents} />
        </Panel>
      </div>

      {data.maintenance.items.length > 0 ? (
        <Panel id="fleet-attention" icon="clock" title={t.attention}>
          <div className="table-wrap" tabIndex={0} role="region" aria-label={t.attention}>
            <table className={`table ${cls("table")}`}>
              <caption className="visually-hidden">{t.attention}</caption>
              <thead>
                <tr>
                  <th scope="col">{t.vehicle}</th>
                  <th scope="col">{t.item}</th>
                  <th scope="col">{t.due}</th>
                  <th scope="col">{t.status}</th>
                </tr>
              </thead>
              <tbody>
                {data.maintenance.items.map((item) => (
                  <tr key={item.scheduleId}>
                    <td>
                      <Link href={`/app/vehicles/${item.vehicle.id}`}>{item.vehicle.name}</Link>
                    </td>
                    <td>{item.title}</td>
                    <td>
                      {[
                        item.nextDueOn ? formatDate(item.nextDueOn) : null,
                        item.nextDueKm !== null ? fill(t.km, { km: item.nextDueKm }) : null,
                      ]
                        .filter(Boolean)
                        .join(` ${t.or} `) || "—"}
                    </td>
                    <td>
                      <Badge tone="caution">
                        {item.status === "overdue" ? t.statusOverdue : t.statusDueSoon}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : null}

      <Panel id="fleet-spending" icon="fuel" title={t.spending}>
        <Notice tone="caution">
          <p className="small">{localizeFixed(data.spending.disclaimer)}</p>
        </Notice>
        {data.spending.lines.length === 0 ? (
          <p className={cls("empty")}>{t.noSpending}</p>
        ) : (
          <div className={cls("spendLines")}>
            {data.spending.lines.map((line) => {
              const largest = Math.max(...line.byCategory.map((entry) => Number(entry.total)), 0);
              return (
                <div key={line.currency} className={cls("spendLine")}>
                  <p className={cls("spendTotal")}>
                    {fill(t.spendingTotal, { currency: line.currency, total: line.total })}{" "}
                    <span className="small muted">
                      {fill(t.spendingSources, {
                        expenses: line.bySource.expenses,
                        serviceRecords: line.bySource.serviceRecords,
                      })}
                    </span>
                  </p>
                  <ul className={cls("bars")}>
                    {line.byCategory.map((entry) => (
                      <li key={entry.category}>
                        <span className={cls("barLabel")}>
                          {fill(t.spendingCategory, {
                            category: titleCase(entry.category),
                            total: entry.total,
                          })}
                        </span>
                        <span className={cls("barTrack")} aria-hidden="true">
                          <span
                            className={cls("barFill")}
                            style={{
                              width: `${String(largest > 0 ? (Number(entry.total) / largest) * 100 : 0)}%`,
                            }}
                          />
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </>
  );
}

/**
 * Maintenance schedules by status as one segmented bar with a legend that carries the numbers,
 * so nothing depends on seeing the colours. Status colours only (no red: red is for emergencies).
 */
function MaintenanceHealth({ maintenance }: { maintenance: FleetDashboardDto["maintenance"] }) {
  const segments = [
    { key: "overdue", label: t.statusOverdue, value: maintenance.overdue },
    { key: "dueSoon", label: t.statusDueSoon, value: maintenance.dueSoon },
    { key: "ok", label: t.healthOk, value: maintenance.ok },
    { key: "unknown", label: t.healthUnknown, value: maintenance.unknown },
  ];
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  if (total === 0) return <p className={cls("empty")}>{t.healthEmpty}</p>;
  return (
    <>
      <div className={cls("health")} aria-hidden="true">
        {segments
          .filter((segment) => segment.value > 0)
          .map((segment) => (
            <span
              key={segment.key}
              className={cls("healthSegment")}
              data-status={segment.key}
              style={{ flexGrow: segment.value }}
            />
          ))}
      </div>
      <ul className={cls("legend")}>
        {segments.map((segment) => (
          <li key={segment.key}>
            <span className={cls("swatch")} data-status={segment.key} aria-hidden="true" />
            <span>{segment.label}</span>
            <strong>{segment.value}</strong>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Incidents in the period by kind, as labelled bars in one colour. */
function IncidentKinds({ incidents }: { incidents: FleetDashboardDto["incidents"] }) {
  const kinds = incidents.byKind.filter((entry) => entry.count > 0);
  if (kinds.length === 0) return <p className={cls("empty")}>{t.byKindEmpty}</p>;
  const largest = Math.max(...kinds.map((entry) => entry.count));
  return (
    <ul className={cls("bars")}>
      {kinds.map((entry) => (
        <li key={entry.kind}>
          <span className={cls("barLabel")}>
            {titleCase(entry.kind)} <strong>{entry.count}</strong>
          </span>
          <span className={cls("barTrack")} aria-hidden="true">
            <span
              className={cls("barFill")}
              style={{ width: `${String((entry.count / largest) * 100)}%` }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

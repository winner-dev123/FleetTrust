"use client";

import { copy, fill } from "@fleettrust/copy";
import {
  formatDate,
  formatDateTime,
  localizeFixed,
  titleCase,
  type FleetDashboardDto,
  type FleetIncidentDto,
  type MyOrganization,
} from "@fleettrust/types";

import { ButtonLink } from "@/components/button";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { EmptyBox, Panel, Row, RowList, StatCard, StatGrid } from "@/components/ui";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { cls, HomeHeader } from "./org-dashboard";

const t = copy.web.org.fleet;
const incidentText = copy.web.org.incidents;

/** Fleet home: four headline numbers, then maintenance, incidents, fleet health and spending. */
export function FleetOverview({ membership }: { membership: MyOrganization }) {
  const { api } = useSession();
  const orgId = membership.organization.id;
  const base = `/app/o/${orgId}`;
  const data = useLoad(async () => {
    const [dashboard, incidents] = await Promise.all([
      api.fleetDashboard(orgId),
      api.fleetIncidents(orgId, { status: "open" }).catch(() => null),
    ]);
    return { dashboard, incidents };
  }, `fleet-${orgId}`);
  const canManageVehicles = membership.permissions.includes("vehicles.manage");
  const vehiclesHref = canManageVehicles ? `${base}/vehicles` : null;
  const name = membership.organization.name;
  const dashboard = data.status === "ready" ? data.data.dashboard : null;

  return (
    <>
      <HomeHeader
        kicker={t.kicker}
        title={fill(t.greeting, { name })}
        documentTitle={name}
        lede={
          <p>
            {dashboard
              ? `${fill(t.window, {
                  days: dashboard.window.days,
                  from: formatDate(dashboard.window.from),
                  to: formatDate(dashboard.window.to),
                })}${dashboard.branchId ? ` · ${t.branchOnly}` : ""}`
              : t.lede}
          </p>
        }
        side={
          canManageVehicles ? (
            <ButtonLink href={`${base}/vehicles`}>
              <Icon name="car" size={18} />
              {t.vehiclesAction}
            </ButtonLink>
          ) : null
        }
      />
      {data.status === "loading" ? <Loading /> : null}
      {data.status === "error" ? <ErrorNotice error={data.error} onRetry={data.reload} /> : null}
      {dashboard ? (
        <Overview
          data={dashboard}
          incidents={data.status === "ready" ? data.data.incidents : null}
          base={base}
          vehiclesHref={vehiclesHref}
        />
      ) : null}
    </>
  );
}

function Overview({
  data,
  incidents,
  base,
  vehiclesHref,
}: {
  data: FleetDashboardDto;
  incidents: readonly FleetIncidentDto[] | null;
  base: string;
  vehiclesHref: string | null;
}) {
  const due = data.maintenance.overdue + data.maintenance.dueSoon;
  const kinds = data.incidents.byKind.filter((entry) => entry.count > 0);
  return (
    <>
      <StatGrid label={t.atAGlance}>
        <StatCard
          label={t.statVehicles}
          value={data.vehicles.active}
          detail={fill(t.statVehiclesDetail, { count: data.vehicles.withDriver })}
          icon="car"
          tone="neutral"
          {...(vehiclesHref ? { href: vehiclesHref } : {})}
        />
        <StatCard
          label={t.statMaintenance}
          value={due}
          detail={fill(t.statMaintenanceDetail, {
            overdue: data.maintenance.overdue,
            soon: data.maintenance.dueSoon,
          })}
          icon="wrench"
          tone={due > 0 ? "caution" : "good"}
          {...(vehiclesHref ? { href: vehiclesHref } : {})}
        />
        <StatCard
          label={t.statIncidents}
          value={data.incidents.open}
          detail={fill(t.statIncidentsDetail, { count: data.incidents.highSeverityOpen })}
          icon="flag"
          tone={data.incidents.open > 0 ? "caution" : "good"}
          href={`${base}/incidents`}
        />
        <StatCard
          label={t.statRequests}
          value={data.serviceRequests.open}
          detail={fill(t.statRequestsDetail, { count: data.serviceRequests.accepted })}
          icon="tools"
        />
      </StatGrid>

      <div className={cls("panels")}>
        <Panel
          id="fleet-attention"
          title={t.attention}
          {...(vehiclesHref
            ? { action: { href: vehiclesHref, label: t.seeAll, hint: t.attention } }
            : {})}
        >
          {data.maintenance.items.length === 0 ? (
            <EmptyBox icon="wrench">
              <p>{t.attentionEmpty}</p>
            </EmptyBox>
          ) : (
            <RowList>
              {data.maintenance.items.slice(0, 4).map((item) => (
                <Row
                  key={item.scheduleId}
                  href={`/app/vehicles/${item.vehicle.id}`}
                  icon="wrench"
                  tone="neutral"
                  title={item.title}
                  detail={item.vehicle.name}
                  meta={
                    [
                      item.nextDueOn ? formatDate(item.nextDueOn) : null,
                      item.nextDueKm !== null ? fill(t.km, { km: item.nextDueKm }) : null,
                    ]
                      .filter(Boolean)
                      .join(` ${t.or} `) || undefined
                  }
                  trailing={
                    <Badge tone="caution">
                      {item.status === "overdue" ? t.statusOverdue : t.statusDueSoon}
                    </Badge>
                  }
                />
              ))}
            </RowList>
          )}
        </Panel>

        <Panel
          id="fleet-incidents"
          title={t.openIncidents}
          footer={{ href: `${base}/incidents`, label: t.seeIncidents }}
        >
          {incidents && incidents.length > 0 ? (
            <RowList>
              {incidents.slice(0, 3).map((incident) => (
                <Row
                  key={incident.id}
                  icon="flag"
                  tone={incident.severity === "high" ? "caution" : "neutral"}
                  title={titleCase(incident.kind)}
                  detail={[incident.vehicle.name, incident.location].filter(Boolean).join(" · ")}
                  meta={formatDateTime(incident.occurredAt)}
                  trailing={
                    <Badge tone={incident.severity === "high" ? "caution" : "neutral"}>
                      {titleCase(incident.severity)}
                    </Badge>
                  }
                />
              ))}
            </RowList>
          ) : (
            <EmptyBox icon="flag">
              <p>{t.openIncidentsEmpty}</p>
            </EmptyBox>
          )}
          {kinds.length > 0 ? (
            <div className={cls("kinds")}>
              <h3>{t.byKind}</h3>
              <ul>
                {kinds.map((entry) => (
                  <li key={entry.kind}>
                    {titleCase(entry.kind)} <strong>{entry.count}</strong>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Panel>

        <Panel id="fleet-health" title={t.health}>
          <MaintenanceHealth maintenance={data.maintenance} />
          <h3 className={cls("subTitle")}>{t.documents}</h3>
          <RowList>
            <Row
              icon="file"
              tone={data.documents.expired > 0 ? "caution" : "good"}
              title={t.expired}
              trailing={<strong className={cls("count")}>{data.documents.expired}</strong>}
            />
            <Row
              icon="calendar"
              tone="neutral"
              title={t.expiringSoon}
              trailing={
                <strong className={cls("count")}>{data.documents.expiringWithin30Days}</strong>
              }
            />
          </RowList>
        </Panel>

        <Panel id="fleet-spending" title={t.spending}>
          <p className={cls("disclaimer")}>{localizeFixed(data.spending.disclaimer)}</p>
          {data.spending.lines.length === 0 ? (
            <EmptyBox icon="fuel">
              <p>{t.noSpending}</p>
            </EmptyBox>
          ) : (
            <div className={cls("spendLines")}>
              {data.spending.lines.map((line) => {
                const largest = Math.max(...line.byCategory.map((entry) => Number(entry.total)), 0);
                return (
                  <div key={line.currency}>
                    <p className={cls("spendTotal")}>
                      {fill(t.spendingTotal, { currency: line.currency, total: line.total })}
                    </p>
                    <p className={cls("spendSources")}>
                      {fill(t.spendingSources, {
                        expenses: line.bySource.expenses,
                        serviceRecords: line.bySource.serviceRecords,
                      })}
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
                          <span className={cls("bar")} aria-hidden="true">
                            <span
                              className={cls("barValue")}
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
      </div>
      <Notice>
        <p className="small">{incidentText.description}</p>
      </Notice>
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
  if (total === 0) {
    return (
      <EmptyBox icon="wrench">
        <p>{t.healthEmpty}</p>
      </EmptyBox>
    );
  }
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

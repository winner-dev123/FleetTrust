"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import {
  CATEGORY_LABELS,
  formatDate,
  formatDateTime,
  titleCase,
  VEHICLE_TYPE_LABELS,
  type InboxDto,
  type ServiceRequestDto,
  type VehicleDto,
} from "@fleettrust/types";
import Link from "next/link";

import { ButtonLink } from "@/components/button";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon, type IconName } from "@/components/icon";
import { vehicleName } from "@/components/vehicle-list";
import { EmptyBox, Panel, Row, RowList, StatCard, StatGrid, TrustNote } from "@/components/ui";
import { useAccount } from "@/lib/account";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import styles from "./dashboard.module.css";

const t = copy.web.app.dashboard;

const cls = (name: string): string => styles[name] ?? "";

const ACTIVE = new Set<ServiceRequestDto["status"]>(["open", "accepted"]);

function activeQuotes(request: ServiceRequestDto): number {
  return request.recipients.reduce(
    (sum, recipient) => sum + recipient.quotes.filter((quote) => quote.status === "active").length,
    0,
  );
}

function anyQuotes(request: ServiceRequestDto): boolean {
  return request.recipients.some((recipient) => recipient.quotes.length > 0);
}

/** Signed-in home: what needs attention, and the quickest way to the main tasks. */
export default function DashboardPage() {
  const { api } = useSession();
  const { me, organizations } = useAccount();
  const overview = useLoad(async () => {
    const [inbox, requests, incidents, vehicles] = await Promise.all([
      api.inbox(),
      api.serviceRequests(),
      api.myIncidents(),
      api.myVehicles(),
    ]);
    return { inbox, requests, incidents, vehicles };
  }, "dashboard");

  const firstRun = !me.profileComplete;
  const title = me.displayName ? fill(t.hello, { name: me.displayName }) : t.title;
  const now = new Date();
  const weekday = new Intl.DateTimeFormat("en", { weekday: "long" }).format(now);
  const date = new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);

  return (
    <>
      <header className={`page-header ${cls("header")}`}>
        <title>{`${title} · FleetTrust`}</title>
        <div>
          <h1>{title}</h1>
          <p className="muted page-header__lede">{t.lede}</p>
        </div>
        <div className={cls("headerSide")}>
          <p className={cls("date")}>
            <span>
              <strong>{date}</strong>
              <span>{weekday}</span>
            </span>
            <Icon name="calendar" size={26} />
          </p>
          <div className={cls("headerActions")}>
            <ButtonLink variant="secondary" href="/search">
              <Icon name="search" size={18} />
              {t.findServices}
            </ButtonLink>
            <ButtonLink href="/app/requests/new">
              <Icon name="plus" size={18} />
              {t.requestQuote}
            </ButtonLink>
          </div>
        </div>
      </header>

      {firstRun ? (
        <NextStep
          icon="user"
          title={t.setupTitle}
          body={t.setupBody}
          action={{ href: "/app/onboarding", label: t.setupAction }}
        />
      ) : null}

      {overview.status === "loading" ? <Loading /> : null}
      {overview.status === "error" ? (
        <ErrorNotice error={overview.error} onRetry={overview.reload} />
      ) : null}
      {overview.status === "ready" ? (
        <>
          {overview.data.incidents
            .filter((incident) => incident.status === "active")
            .map((incident) => (
              <Notice key={incident.id} tone="danger" title={t.alertActive}>
                <p>
                  {fill(t.alertRaised, {
                    category: incident.categoryLabel,
                    time: formatDateTime(incident.createdAt),
                  })}
                </p>
                <ButtonLink variant="danger" href={`/app/emergency/${incident.id}`}>
                  {t.openAlert}
                </ButtonLink>
              </Notice>
            ))}
          {firstRun ? null : (
            <SmartNextStep requests={overview.data.requests} vehicles={overview.data.vehicles} />
          )}
          <Overview
            inbox={overview.data.inbox}
            requests={overview.data.requests}
            vehicles={overview.data.vehicles}
          />
        </>
      ) : null}

      <div className={cls("bottom")}>
        <section className={cls("emergency")} aria-labelledby="dash-emergency">
          <div className={cls("emergencyText")}>
            <h2 id="dash-emergency">{t.emergencyTitle}</h2>
            <p>{t.emergencyBody}</p>
            <ButtonLink variant="danger" href="/app/emergency">
              <Icon name="alert" size={18} />
              {t.emergencyAction}
            </ButtonLink>
          </div>
          <div className={cls("emergencyPhoto")} aria-hidden="true" />
        </section>

        <Panel id="dash-orgs" title={t.organizations} icon="building">
          {organizations.length === 0 ? (
            <EmptyBox icon="building">
              <p>
                {t.noOrganizations} <Link href="/app/onboarding">{t.addBusiness}</Link>.
              </p>
            </EmptyBox>
          ) : (
            <RowList>
              {organizations.map((entry) => (
                <Row
                  key={entry.membershipId}
                  href={`/app/o/${entry.organization.id}`}
                  icon={entry.organization.kind === "provider" ? "wrench" : "tow"}
                  title={entry.organization.name}
                  detail={`${
                    entry.organization.kind === "provider" ? t.providerKind : t.fleetKind
                  } · ${titleCase(entry.role)}`}
                />
              ))}
            </RowList>
          )}
        </Panel>
      </div>

      <TrustNote>{t.trustNote}</TrustNote>
    </>
  );
}

function NextStep({
  icon,
  title,
  body,
  action,
}: {
  icon: IconName;
  title: string;
  body: string;
  action?: { href: string; label: string };
}) {
  return (
    <section className={cls("nextStep")} aria-labelledby="dash-next">
      <span className={cls("nextIcon")}>
        <Icon name={icon} size={22} />
      </span>
      <div className={cls("nextText")}>
        <p className={cls("eyebrow")}>{t.nextStep}</p>
        <h2 id="dash-next">{title}</h2>
        <p>{body}</p>
      </div>
      {action ? (
        <ButtonLink variant="secondary" href={action.href}>
          {action.label}
          <Icon name="arrow" size={18} />
        </ButtonLink>
      ) : null}
    </section>
  );
}

/** The single most useful thing to do now: review quotes, then overdue maintenance, then a vehicle. */
function SmartNextStep({
  requests,
  vehicles,
}: {
  requests: readonly ServiceRequestDto[];
  vehicles: readonly VehicleDto[];
}) {
  const withQuotes = requests.filter(
    (request) => request.status === "open" && activeQuotes(request) > 0,
  );
  const quotes = withQuotes.reduce((sum, request) => sum + activeQuotes(request), 0);
  const overdue = vehicles.filter(
    (vehicle) => vehicle.status === "active" && vehicle.maintenance.overdue > 0,
  );
  const [firstQuoted] = withQuotes;
  const [firstOverdue] = overdue;

  if (firstQuoted) {
    return (
      <NextStep
        icon="check"
        title={plural(quotes, t.quotesTitle)}
        body={t.quotesBody}
        action={{ href: `/app/requests/${firstQuoted.id}`, label: t.quotesAction }}
      />
    );
  }
  if (firstOverdue) {
    return (
      <NextStep
        icon="wrench"
        title={plural(overdue.length, t.maintenanceTitle)}
        body={t.maintenanceBody}
        action={{ href: `/app/vehicles/${firstOverdue.id}`, label: t.maintenanceAction }}
      />
    );
  }
  if (vehicles.length === 0) {
    return (
      <NextStep
        icon="car"
        title={t.vehicleTitle}
        body={t.vehicleBody}
        action={{ href: "/app/vehicles", label: t.vehicleAction }}
      />
    );
  }
  return <NextStep icon="shield" title={t.doneTitle} body={t.doneBody} />;
}

function Overview({
  inbox,
  requests,
  vehicles,
}: {
  inbox: InboxDto;
  requests: readonly ServiceRequestDto[];
  vehicles: readonly VehicleDto[];
}) {
  const active = requests.filter((request) => ACTIVE.has(request.status));
  const open = requests.filter((request) => request.status === "open");
  const quotes = open.reduce((sum, request) => sum + activeQuotes(request), 0);
  const activeVehicles = vehicles.filter((vehicle) => vehicle.status === "active");
  const overdue = activeVehicles.reduce((sum, vehicle) => sum + vehicle.maintenance.overdue, 0);
  const soon = activeVehicles.reduce((sum, vehicle) => sum + vehicle.maintenance.dueSoon, 0);

  return (
    <>
      <StatGrid label={t.atAGlance}>
        <StatCard
          label={t.openRequestsStat}
          value={active.length}
          detail={t.requestsDetail}
          icon="wrench"
          href="/app/requests"
        />
        <StatCard
          label={t.quotesStat}
          value={quotes}
          detail={fill(t.quotesDetail, { count: open.length })}
          icon="check"
          tone="good"
          href="/app/requests"
        />
        <StatCard
          label={t.maintenanceStat}
          value={overdue + soon}
          detail={fill(t.maintenanceDetail, { overdue, soon })}
          icon="calendar"
          tone={overdue > 0 ? "danger" : "caution"}
          href="/app/vehicles"
        />
        <StatCard
          label={t.unreadConversations}
          value={inbox.unreadConversations}
          detail={fill(t.notificationsDetail, { count: inbox.unreadNotifications })}
          icon="message"
          tone="neutral"
          href="/app/messages"
        />
      </StatGrid>

      <div className={cls("columns")}>
        <Panel
          id="dash-requests"
          title={t.activeRequests}
          action={{ href: "/app/requests", label: t.seeAll, hint: t.activeRequests }}
        >
          {active.length === 0 ? (
            <EmptyBox icon="wrench">
              <p>{t.noRequests}</p>
            </EmptyBox>
          ) : (
            <RowList>
              {active.slice(0, 4).map((request) => (
                <RequestRow key={request.id} request={request} />
              ))}
            </RowList>
          )}
        </Panel>

        <Panel
          id="dash-vehicles"
          title={t.vehicles}
          action={{ href: "/app/vehicles", label: t.seeAll, hint: t.vehicles }}
        >
          {activeVehicles.length === 0 ? (
            <EmptyBox icon="car">
              <p>
                {t.noVehicles} <Link href="/app/vehicles">{t.vehicleAction}</Link>
              </p>
            </EmptyBox>
          ) : (
            <RowList>
              {activeVehicles.slice(0, 4).map((vehicle) => (
                <VehicleRow key={vehicle.id} vehicle={vehicle} />
              ))}
            </RowList>
          )}
        </Panel>

        <Panel
          id="dash-latest"
          title={t.latest}
          action={{ href: "/app/notifications", label: t.seeAll, hint: t.latest }}
        >
          {inbox.notifications.length === 0 ? (
            <EmptyBox icon="bell">
              <p>{t.noNotifications}</p>
            </EmptyBox>
          ) : (
            <RowList>
              {inbox.notifications.slice(0, 4).map((notification) => (
                <Row
                  key={notification.id}
                  icon="bell"
                  tone={notification.readAt ? "neutral" : "primary"}
                  title={notification.title}
                  detail={notification.body}
                  trailing={notification.readAt ? null : <Badge>{t.newMark}</Badge>}
                />
              ))}
            </RowList>
          )}
        </Panel>
      </div>
    </>
  );
}

function RequestRow({ request }: { request: ServiceRequestDto }) {
  const vehicle =
    request.vehicle.registration ??
    ([request.vehicle.make, request.vehicle.model].filter(Boolean).join(" ") ||
      VEHICLE_TYPE_LABELS[request.vehicle.vehicleType]);
  const quoted = anyQuotes(request) || request.status !== "open";
  const step = request.status === "accepted" ? t.stepAccepted : quoted ? t.stepQuoted : t.stepSent;
  return (
    <Row
      href={`/app/requests/${request.id}`}
      icon="wrench"
      title={request.description}
      detail={fill(t.requestFor, { category: CATEGORY_LABELS[request.category], vehicle })}
      meta={fill(t.sentOn, { date: formatDate(request.createdAt) })}
      trailing={<Badge tone={request.status === "accepted" ? "verified" : "caution"}>{step}</Badge>}
    />
  );
}

function VehicleRow({ vehicle }: { vehicle: VehicleDto }) {
  const pill =
    vehicle.maintenance.overdue > 0 ? (
      <Badge tone="danger">
        {fill(copy.web.vehicles.overdue, { count: vehicle.maintenance.overdue })}
      </Badge>
    ) : vehicle.maintenance.dueSoon > 0 ? (
      <Badge tone="caution">
        {fill(copy.web.vehicles.dueSoon, { count: vehicle.maintenance.dueSoon })}
      </Badge>
    ) : (
      <Badge tone="verified">{copy.web.vehicles.noneDue}</Badge>
    );
  return (
    <Row
      href={`/app/vehicles/${vehicle.id}`}
      icon="car"
      tone="neutral"
      title={vehicleName(vehicle)}
      detail={vehicle.registration ?? VEHICLE_TYPE_LABELS[vehicle.vehicleType]}
      trailing={pill}
    />
  );
}

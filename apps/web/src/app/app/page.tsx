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
  const today = new Intl.DateTimeFormat("en", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  return (
    <>
      <header className={cls("hero")}>
        <title>{`${title} · FleetTrust`}</title>
        <div className={cls("heroText")}>
          <p className={cls("date")}>{today}</p>
          <h1>{title}</h1>
          <p className={cls("lede")}>{t.lede}</p>
        </div>
        <div className={cls("heroActions")}>
          <ButtonLink href="/app/requests/new">{t.requestQuote}</ButtonLink>
          <ButtonLink variant="secondary" href="/search">
            {t.findServices}
          </ButtonLink>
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
        </>
      ) : null}

      <QuickActions />

      {overview.status === "ready" ? (
        <Overview
          inbox={overview.data.inbox}
          requests={overview.data.requests}
          vehicles={overview.data.vehicles}
        />
      ) : null}

      <section className={cls("panel")} aria-labelledby="dash-orgs">
        <PanelHeading id="dash-orgs" icon="building" title={t.organizations} />
        {organizations.length === 0 ? (
          <p className={cls("empty")}>
            {t.noOrganizations} <Link href="/app/onboarding">{t.addBusiness}</Link>.
          </p>
        ) : (
          <ul className={cls("orgList")}>
            {organizations.map((entry) => (
              <li key={entry.membershipId}>
                <Link className={cls("orgLink")} href={`/app/o/${entry.organization.id}`}>
                  <span className={cls("orgIcon")}>
                    <Icon name={entry.organization.kind === "provider" ? "wrench" : "tow"} />
                  </span>
                  <span className={cls("orgText")}>
                    <strong>{entry.organization.name}</strong>
                    <span className="small muted">
                      {entry.organization.kind === "provider" ? t.providerKind : t.fleetKind} ·{" "}
                      {titleCase(entry.role)}
                    </span>
                  </span>
                  <span className={cls("arrow")}>
                    <Icon name="arrow" size={18} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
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
        <Icon name={icon} size={24} />
      </span>
      <div className={cls("nextText")}>
        <p className={cls("eyebrow")}>{t.nextStep}</p>
        <h2 id="dash-next">{title}</h2>
        <p>{body}</p>
      </div>
      {action ? (
        <ButtonLink href={action.href}>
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

function QuickActions() {
  const actions: { href: string; icon: IconName; title: string; body: string; danger?: true }[] = [
    { href: "/app/requests/new", icon: "wrench", title: t.requestQuote, body: t.quickRequest },
    { href: "/search", icon: "search", title: t.findServices, body: t.quickFind },
    { href: "/app/vehicles", icon: "car", title: t.quickVehiclesTitle, body: t.quickVehicles },
    {
      href: "/app/emergency",
      icon: "alert",
      title: t.emergencyTitle,
      body: t.emergencyBody,
      danger: true,
    },
  ];
  return (
    <section aria-labelledby="dash-quick">
      <h2 id="dash-quick" className="visually-hidden">
        {t.quickActions}
      </h2>
      <ul className={cls("quickGrid")}>
        {actions.map((action) => (
          <li key={action.href}>
            <Link
              className={action.danger ? `${cls("quick")} ${cls("quickDanger")}` : cls("quick")}
              href={action.href}
            >
              <span className={cls("quickIcon")}>
                <Icon name={action.icon} size={22} />
              </span>
              <strong>{action.title}</strong>
              <span className={cls("quickBody")}>{action.body}</span>
              <span className={cls("arrow")}>
                <Icon name="arrow" size={18} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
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
  const quotes = requests
    .filter((request) => request.status === "open")
    .reduce((sum, request) => sum + activeQuotes(request), 0);
  const stats: { label: string; value: number; href: string; icon: IconName }[] = [
    { label: t.openRequestsStat, value: active.length, href: "/app/requests", icon: "wrench" },
    { label: t.quotesStat, value: quotes, href: "/app/requests", icon: "check" },
    {
      label: t.unreadNotifications,
      value: inbox.unreadNotifications,
      href: "/app/notifications",
      icon: "bell",
    },
    {
      label: t.unreadConversations,
      value: inbox.unreadConversations,
      href: "/app/messages",
      icon: "message",
    },
  ];
  const activeVehicles = vehicles.filter((vehicle) => vehicle.status === "active");

  return (
    <>
      <section aria-labelledby="dash-glance">
        <h2 id="dash-glance" className="visually-hidden">
          {t.atAGlance}
        </h2>
        <ul className={cls("stats")}>
          {stats.map((stat) => (
            <li key={stat.label}>
              <Link className={cls("stat")} href={stat.href}>
                <span className={cls("statIcon")}>
                  <Icon name={stat.icon} size={18} />
                </span>
                <span className={cls("statValue")}>{stat.value}</span>
                <span className={cls("statLabel")}>{stat.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className={cls("columns")}>
        <section className={cls("panel")} aria-labelledby="dash-requests">
          <PanelHeading
            id="dash-requests"
            icon="wrench"
            title={t.activeRequests}
            link="/app/requests"
          />
          {active.length === 0 ? (
            <p className={cls("empty")}>{t.noRequests}</p>
          ) : (
            <ul className={cls("requestList")}>
              {active.slice(0, 3).map((request) => (
                <RequestCard key={request.id} request={request} />
              ))}
            </ul>
          )}
        </section>

        <div className={cls("side")}>
          <section className={cls("panel")} aria-labelledby="dash-vehicles">
            <PanelHeading id="dash-vehicles" icon="car" title={t.vehicles} link="/app/vehicles" />
            {activeVehicles.length === 0 ? (
              <p className={cls("empty")}>
                {t.noVehicles} <Link href="/app/vehicles">{t.vehicleAction}</Link>
              </p>
            ) : (
              <ul className={cls("vehicleList")}>
                {activeVehicles.slice(0, 3).map((vehicle) => (
                  <VehicleRow key={vehicle.id} vehicle={vehicle} />
                ))}
              </ul>
            )}
          </section>

          <section className={cls("panel")} aria-labelledby="dash-latest">
            <PanelHeading id="dash-latest" icon="bell" title={t.latest} link="/app/notifications" />
            {inbox.notifications.length === 0 ? (
              <p className={cls("empty")}>{t.noNotifications}</p>
            ) : (
              <ul className={cls("feed")}>
                {inbox.notifications.slice(0, 4).map((notification) => (
                  <li key={notification.id} data-unread={notification.readAt ? undefined : "true"}>
                    <span className={cls("feedTitle")}>
                      <strong>{notification.title}</strong>
                      {notification.readAt ? null : <Badge>{t.newMark}</Badge>}
                    </span>
                    <span className="small muted">{notification.body}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function PanelHeading({
  id,
  icon,
  title,
  link,
}: {
  id: string;
  icon: IconName;
  title: string;
  link?: string;
}) {
  return (
    <div className={cls("panelHead")}>
      <h2 id={id}>
        <span className={cls("panelIcon")}>
          <Icon name={icon} size={18} />
        </span>
        {title}
      </h2>
      {link ? (
        <Link className={cls("panelLink")} href={link}>
          {t.seeAll}
          <span className="visually-hidden"> {title.toLowerCase()}</span>
        </Link>
      ) : null}
    </div>
  );
}

function RequestCard({ request }: { request: ServiceRequestDto }) {
  const vehicle =
    request.vehicle.registration ??
    ([request.vehicle.make, request.vehicle.model].filter(Boolean).join(" ") ||
      VEHICLE_TYPE_LABELS[request.vehicle.vehicleType]);
  const reached = [
    true,
    anyQuotes(request) || request.status !== "open",
    request.status === "accepted",
    false,
  ];
  const current = reached.lastIndexOf(true);
  const steps = [t.stepSent, t.stepQuoted, t.stepAccepted, t.stepDone];
  return (
    <li className={cls("request")}>
      <Link className={cls("requestLink")} href={`/app/requests/${request.id}`}>
        <span className={cls("requestMeta")}>
          {fill(t.requestFor, { category: CATEGORY_LABELS[request.category], vehicle })}
        </span>
        <strong className={cls("requestTitle")}>{request.description}</strong>
        <span className="small muted">
          {fill(t.sentOn, { date: formatDate(request.createdAt) })}
        </span>
      </Link>
      <ol className={cls("timeline")} aria-label={t.progress}>
        {steps.map((label, index) => (
          <li
            key={index}
            data-reached={reached[index] ? "true" : undefined}
            aria-current={index === current ? "step" : undefined}
          >
            <span className={cls("dot")}>
              {reached[index] ? <Icon name="check" size={12} /> : null}
            </span>
            <span className={cls("stepLabel")}>{label}</span>
          </li>
        ))}
      </ol>
    </li>
  );
}

function VehicleRow({ vehicle }: { vehicle: VehicleDto }) {
  return (
    <li>
      <Link className={cls("vehicle")} href={`/app/vehicles/${vehicle.id}`}>
        <span className={cls("vehicleIcon")}>
          <Icon name="car" size={20} />
        </span>
        <span className={cls("vehicleText")}>
          <strong>{vehicleName(vehicle)}</strong>
          {vehicle.maintenance.overdue > 0 ? (
            <Badge tone="danger">
              {fill(copy.web.vehicles.overdue, { count: vehicle.maintenance.overdue })}
            </Badge>
          ) : vehicle.maintenance.dueSoon > 0 ? (
            <Badge tone="caution">
              {fill(copy.web.vehicles.dueSoon, { count: vehicle.maintenance.dueSoon })}
            </Badge>
          ) : (
            <span className="small muted">{copy.web.vehicles.noneDue}</span>
          )}
        </span>
        {vehicle.registration ? <span className={cls("plate")}>{vehicle.registration}</span> : null}
      </Link>
    </li>
  );
}

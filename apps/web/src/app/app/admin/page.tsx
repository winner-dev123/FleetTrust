"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import {
  formatDate,
  formatDateTime,
  STAFF_ROLE_LABELS,
  STAFF_ROLE_SCOPES,
  titleCase,
  type ModerationQueueItem,
  type TrustDashboardDto,
} from "@fleettrust/types";
import Link from "next/link";

import { Badge, ErrorNotice, Loading } from "@/components/feedback";
import { Icon, type IconName } from "@/components/icon";
import { EmptyBox, Panel, Row, RowList, StatCard, StatGrid } from "@/components/ui";
import { adminSections } from "@/lib/admin";
import { useAdmin } from "@/lib/admin-context";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { actionIcon, cx, Disc, todayLabel } from "./admin-ui";

const t = copy.web.admin.home;

const SECTION_ICONS: Record<string, IconName> = {
  "/app/admin/verification": "shield",
  "/app/admin/billing": "file",
  "/app/admin/moderation": "flag",
  "/app/admin/support": "inbox",
  "/app/admin/staff": "users",
  "/app/admin/features": "sliders",
  "/app/admin/taxonomy": "tools",
  "/app/admin/audit": "clock",
  "/app/admin/security": "check",
};

/** Console home: the person's roles and sections, plus the trust and safety overview. */
export default function AdminPage() {
  const me = useAdmin();
  const trust =
    me.roles.includes("trust_safety_moderator") || me.roles.includes("verification_reviewer");
  const sections = adminSections(me.roles).filter((section) => section.href !== "/app/admin");

  return (
    <>
      <header className={`page-header ${cx("header")}`}>
        <title>{`${t.title} · FleetTrust`}</title>
        <div>
          <h1>{t.title}</h1>
          <p className="muted page-header__lede">{t.description}</p>
        </div>
        <div className={cx("headerSide")}>
          <p className={cx("date")}>
            {todayLabel()}
            <Icon name="calendar" size={20} />
          </p>
        </div>
      </header>

      {trust ? (
        <TrustOverview />
      ) : (
        <div className={cx("topCards")}>
          <RoleCard />
        </div>
      )}

      <Panel id="admin-sections" title={t.sections} icon="sliders">
        <ul className={cx("sectionLinks")}>
          {sections.map((section) => (
            <li key={section.href}>
              <Link className={cx("sectionLink")} href={section.href}>
                <Disc icon={SECTION_ICONS[section.href] ?? "sliders"} size="small" />
                <span>{section.label}</span>
                <Icon name="next" size={18} />
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}

/** What each of the person's staff roles allows (least privilege, SRS §2.3). */
function RoleCard() {
  const me = useAdmin();
  return (
    <section className={cx("roleCard")} aria-labelledby="admin-roles">
      <Disc icon="shield" size="large" tone="caution" />
      <div>
        <h2 id="admin-roles">{t.yourRoles}</h2>
        <ul className={cx("roleList")}>
          {me.roles.map((role) => (
            <li key={role}>
              <strong>{STAFF_ROLE_LABELS[role]}</strong>
              <span>{STAFF_ROLE_SCOPES[role]}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * Trust and safety overview, shared by moderators and verification reviewers. Everyone else
 * gets 404 from the API, so it isn't loaded for them.
 */
function TrustOverview() {
  const { api } = useSession();
  const me = useAdmin();
  const moderator = me.roles.includes("trust_safety_moderator");
  const reviewer = me.roles.includes("verification_reviewer");
  const data = useLoad(async () => {
    const [dashboard, queue] = await Promise.all([
      api.trustDashboard(),
      // Only trust and safety moderators can read the queue; reviewers see the dashboard only.
      api.moderationQueue().catch(() => null),
    ]);
    return { dashboard, queue };
  }, "admin");

  if (data.status === "loading") return <Loading />;
  if (data.status === "error") return <ErrorNotice error={data.error} onRetry={data.reload} />;
  const { dashboard, queue } = data.data;

  return (
    <>
      <div className={cx("topCards")}>
        <RoleCard />
        <StatGrid label={t.atAGlance}>
          <StatCard
            label={t.reports}
            value={dashboard.reports.open}
            detail={t.reportsOpenDetail}
            icon="flag"
            href={moderator ? "/app/admin/moderation" : undefined}
          />
          <StatCard
            label={t.verification}
            value={dashboard.verification.casesWaiting}
            detail={t.casesWaitingDetail}
            icon="shield"
            tone="good"
            href={reviewer ? "/app/admin/verification" : undefined}
          />
          <StatCard
            label={t.emergency}
            value={dashboard.emergency.flaggedActive}
            detail={t.flaggedAlertsDetail}
            icon="alert"
            tone="caution"
          />
        </StatGrid>
      </div>

      <div className={cx("columns")}>
        <Summary dashboard={dashboard} />
        <Queues dashboard={dashboard} queue={queue} moderator={moderator} reviewer={reviewer} />
      </div>

      <Panel
        id="admin-recent"
        title={t.recent}
        icon="clock"
        action={{ href: "/app/admin/audit", label: t.fullActivity }}
      >
        {dashboard.recentActions.length === 0 ? (
          <EmptyBox icon="clock">
            <p>{t.noRecent}</p>
          </EmptyBox>
        ) : (
          <ul className={cx("activity")}>
            {dashboard.recentActions.slice(0, 8).map((action) => (
              <li key={`${action.at}-${action.action}-${action.targetId ?? ""}`}>
                <Disc icon={actionIcon(action.action)} size="small" tone="neutral" />
                <span className={cx("activityText")}>
                  <strong>
                    <code>{action.action}</code>
                  </strong>
                  <span>{titleCase(action.targetType)}</span>
                  <span>{formatDateTime(action.at)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}

function Summary({ dashboard }: { dashboard: TrustDashboardDto }) {
  const days = dashboard.reports.last14Days;
  const peak = Math.max(1, ...days.map((day) => day.count));
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const first = days[0];
  const last = days[days.length - 1];
  return (
    <Panel id="admin-summary" title={t.trust} icon="shield">
      <div className="stack">
        <dl className={cx("miniStats")}>
          <MiniStat label={t.articlesWaiting} value={dashboard.pendingModeration.articles} />
          <MiniStat label={t.jobsWaiting} value={dashboard.pendingModeration.jobs} />
          <MiniStat label={t.suspensionsStat} value={dashboard.members.activeSuspensions} />
          <MiniStat label={t.warningsStat} value={dashboard.members.warningsLast30Days} />
          <MiniStat label={t.powerUsers} value={dashboard.members.powerUsers} />
        </dl>
        <div className={cx("chart")}>
          <p className={cx("chartHead")}>
            {t.reportsChart}
            <span>{plural(total, t.reportsTotal)}</span>
          </p>
          {/* Each column's tooltip and the table below carry the exact numbers. */}
          <ul className={cx("bars")} aria-hidden="true">
            {days.map((day) => (
              <li
                key={day.date}
                className={cx("bar")}
                title={`${formatDate(day.date)}: ${String(day.count)}`}
              >
                <span style={{ height: `${String((day.count / peak) * 100)}%` }} />
              </li>
            ))}
          </ul>
          {first && last ? (
            <p className={cx("chartAxis")} aria-hidden="true">
              <span>{formatDate(first.date)}</span>
              <span>{formatDate(last.date)}</span>
            </p>
          ) : null}
          <details className={cx("details")}>
            <summary>{t.showTable}</summary>
            <div className="table-wrap" tabIndex={0} role="region" aria-label={t.reportsPerDay}>
              <table className="table">
                <caption className="visually-hidden">{t.reportsPerDay}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t.day}</th>
                    <th scope="col">{t.reportsColumn}</th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((day) => (
                    <tr key={day.date}>
                      <td>{formatDate(day.date)}</td>
                      <td>{day.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      </div>
    </Panel>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className={cx("miniStat")}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Queues({
  dashboard,
  queue,
  moderator,
  reviewer,
}: {
  dashboard: TrustDashboardDto;
  queue: readonly ModerationQueueItem[] | null;
  moderator: boolean;
  reviewer: boolean;
}) {
  return (
    <Panel id="admin-queues" title={t.queues} icon="inbox">
      <div className="stack">
        <ul className={cx("queueList")}>
          <QueueItem
            href={moderator ? "/app/admin/moderation" : undefined}
            icon="flag"
            title={t.queue}
            detail={t.queueDetail}
            total={queue ? queue.length : dashboard.reports.open}
            totalLabel={queue ? t.itemsWaiting : t.reportsOpen}
            pills={[
              fill(t.articlesPill, { count: dashboard.pendingModeration.articles }),
              fill(t.jobsPill, { count: dashboard.pendingModeration.jobs }),
              fill(t.appealsPill, { count: dashboard.appeals.open }),
            ]}
          />
          <QueueItem
            href={reviewer ? "/app/admin/verification" : undefined}
            icon="shield"
            title={t.verificationQueue}
            detail={t.verificationQueueDetail}
            total={dashboard.verification.casesWaiting}
            totalLabel={t.casesWaiting}
            pills={[fill(t.appealsPill, { count: dashboard.appeals.verificationOpen })]}
          />
        </ul>
        {queue && queue.length > 0 ? (
          <>
            <h3 className={cx("chartHead")}>{t.oldest}</h3>
            <RowList>
              {queue.slice(0, 3).map((item) => (
                <Row
                  key={`${item.targetType}-${item.targetId}`}
                  href={`/app/admin/moderation/${item.targetType}/${item.targetId}`}
                  icon="flag"
                  tone="caution"
                  title={item.title}
                  detail={plural(item.openReports, t.queueLine, {
                    type: titleCase(item.targetType),
                    reasons: item.reasons.map(titleCase).join(", "),
                    time: formatDateTime(item.waitingSince),
                  })}
                />
              ))}
            </RowList>
          </>
        ) : null}
        {queue?.length === 0 ? (
          <EmptyBox icon="check">
            <p>{t.nothingWaiting}</p>
          </EmptyBox>
        ) : null}
      </div>
    </Panel>
  );
}

function QueueItem({
  href,
  icon,
  title,
  detail,
  total,
  totalLabel,
  pills,
}: {
  href?: string;
  icon: IconName;
  title: string;
  detail: string;
  total: number;
  totalLabel: string;
  pills: string[];
}) {
  const body = (
    <>
      <Disc icon={icon} />
      <span className={cx("queueText")}>
        <strong>{title}</strong>
        <span>{detail}</span>
      </span>
      {href ? (
        <span className={cx("queueChevron")} aria-hidden="true">
          <Icon name="next" size={18} />
        </span>
      ) : null}
      <span className={cx("queueNumbers")}>
        <span className={cx("queueTotal")}>
          <b>{total}</b>
          <span>{totalLabel}</span>
        </span>
        <span className={cx("pills")}>
          {pills.map((pill) => (
            <Badge key={pill} tone="caution">
              {pill}
            </Badge>
          ))}
        </span>
      </span>
    </>
  );
  return (
    <li>
      {href ? (
        <Link className={cx("queueItem")} href={href}>
          {body}
        </Link>
      ) : (
        <div className={cx("queueItem")}>{body}</div>
      )}
    </li>
  );
}

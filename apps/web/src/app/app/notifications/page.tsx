"use client";

import { copy, fill } from "@fleettrust/copy";
import { formatDate, intlLocale, notificationHref, type NotificationDto } from "@fleettrust/types";
import Link from "next/link";
import { useState } from "react";

import { Badge, EmptyState, ErrorNotice, Loading } from "@/components/feedback";
import { Icon, type IconName } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { EmptyBox } from "@/components/ui";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import styles from "./notifications.module.css";

const t = copy.web.app.notifications;

const cls = (name: string): string => styles[name] ?? "";

const KIND_ICONS: Readonly<Record<NotificationDto["kind"], IconName>> = {
  friend_request: "users",
  friend_accepted: "users",
  group_join_request: "users",
  group_approved: "users",
  article_comment: "message",
  content_moderated: "flag",
  service_request: "wrench",
  quote_received: "file",
  quote_accepted: "check",
  provider_cancelled: "alert",
  maintenance_due: "wrench",
  document_expiring: "calendar",
  appointment_booked: "calendar",
  appointment_changed: "calendar",
  appointment_assigned: "calendar",
  part_inquiry: "tools",
  part_inquiry_answered: "tools",
  referral_proposed: "arrow",
  referral_decided: "arrow",
  job_application: "briefcase",
  job_application_update: "briefcase",
  account_sanctioned: "flag",
  power_user: "shield",
  appeal_decided: "shield",
};

const UNITS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
];

/** "10 minutes ago", "yesterday"; the date once it's a week old. */
function ago(iso: string, now = Date.now()): string {
  const elapsed = now - new Date(iso).getTime();
  if (elapsed >= 7 * 86_400_000) return formatDate(iso);
  const format = new Intl.RelativeTimeFormat(intlLocale(), { numeric: "auto" });
  for (const [unit, size] of UNITS) {
    if (elapsed >= size) return format.format(-Math.floor(elapsed / size), unit);
  }
  return format.format(0, "minute");
}

/** Notifications as rows with icon discs, an All/Unread switch and "Mark all as read". */
export default function NotificationsPage() {
  const { api } = useSession();
  const inbox = useLoad(() => api.inbox(), "inbox");
  const [unreadOnly, setUnreadOnly] = useState(false);

  const unread = inbox.status === "ready" ? inbox.data.unreadNotifications : 0;

  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      {inbox.status === "loading" ? <Loading /> : null}
      {inbox.status === "error" ? <ErrorNotice error={inbox.error} onRetry={inbox.reload} /> : null}
      {inbox.status === "ready" ? (
        inbox.data.notifications.length === 0 ? (
          <EmptyState icon="bell" title={t.empty} />
        ) : (
          <section className={cls("panel")} aria-label={t.title}>
            <div className={cls("bar")}>
              <div className={cls("tabs")} role="group" aria-label={t.show}>
                <button
                  type="button"
                  className={cls("tab")}
                  aria-pressed={!unreadOnly}
                  onClick={() => {
                    setUnreadOnly(false);
                  }}
                >
                  {t.all}
                </button>
                <button
                  type="button"
                  className={cls("tab")}
                  aria-pressed={unreadOnly}
                  onClick={() => {
                    setUnreadOnly(true);
                  }}
                >
                  {fill(t.unread, { count: unread })}
                </button>
              </div>
              {unread > 0 ? (
                <button
                  type="button"
                  className={cls("markAll")}
                  onClick={() =>
                    void api.markAllNotificationsRead().then(inbox.reload, inbox.reload)
                  }
                >
                  {t.markAllRead}
                </button>
              ) : null}
            </div>
            <Rows
              notifications={inbox.data.notifications.filter(
                (notification) => !unreadOnly || notification.readAt === null,
              )}
              onRead={(id) => void api.markNotificationRead(id).then(inbox.reload, inbox.reload)}
            />
          </section>
        )
      ) : null}
    </>
  );
}

function Rows({
  notifications,
  onRead,
}: {
  notifications: readonly NotificationDto[];
  onRead: (id: string) => void;
}) {
  if (notifications.length === 0) {
    return (
      <EmptyBox icon="check">
        <p>{t.caughtUp}</p>
      </EmptyBox>
    );
  }
  return (
    <ul className={cls("rows")}>
      {notifications.map((notification) => {
        const href = notificationHref(notification);
        const fresh = notification.readAt === null;
        return (
          <li
            key={notification.id}
            className={fresh ? `${cls("row")} ${cls("fresh")}` : cls("row")}
          >
            <span className={cls("disc")} aria-hidden="true">
              <Icon name={KIND_ICONS[notification.kind]} size={26} />
            </span>
            <div className={cls("text")}>
              <p className={cls("title")}>
                <strong>{notification.title}</strong>
                {fresh ? <Badge tone="caution">{t.newMark}</Badge> : null}
              </p>
              <p className={cls("body")}>{notification.body}</p>
              {href ? (
                <Link className={cls("open")} href={href}>
                  {t.open}
                  <span className="visually-hidden">: {notification.title}</span>
                  <Icon name="arrow" size={16} />
                </Link>
              ) : null}
            </div>
            <div className={cls("side")}>
              <time dateTime={notification.createdAt}>{ago(notification.createdAt)}</time>
              {fresh ? (
                <button
                  type="button"
                  className={cls("read")}
                  onClick={() => {
                    onRead(notification.id);
                  }}
                >
                  {t.markRead}
                  <span className="visually-hidden">: {notification.title}</span>
                </button>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

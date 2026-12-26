"use client";

import { copy, fill } from "@fleettrust/copy";
import {
  formatDate,
  type FriendRequestDto,
  intlLocale,
  notificationHref,
  type NotificationDto,
} from "@fleettrust/types";
import Link from "next/link";
import { useState } from "react";

import { Badge, EmptyState, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { FriendRequestActions, type FriendRequestOutcome } from "@/components/friend-requests";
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
  // Friend requests still waiting for an answer get Accept and Decline on their notification.
  const requests = useLoad(() => api.friendRequests("incoming"), "notification-friend-requests");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [outcome, setOutcome] = useState<FriendRequestOutcome | null>(null);
  const pending = new Map(
    (requests.status === "ready" ? requests.data : []).map((request) => [request.id, request]),
  );

  const unread = inbox.status === "ready" ? inbox.data.unreadNotifications : 0;

  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      {outcome ? (
        <Notice tone={outcome.ok ? "success" : "danger"} live="polite">
          <p>{outcome.text}</p>
        </Notice>
      ) : null}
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
              pending={pending}
              onAnswered={(id, result) => {
                setOutcome(result);
                requests.reload();
                void api.markNotificationRead(id).then(inbox.reload, inbox.reload);
              }}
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
  pending,
  onAnswered,
}: {
  notifications: readonly NotificationDto[];
  onRead: (id: string) => void;
  /** Incoming friend requests still open, by id. */
  pending: ReadonlyMap<string, FriendRequestDto>;
  onAnswered: (notificationId: string, outcome: FriendRequestOutcome) => void;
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
        const request =
          notification.kind === "friend_request"
            ? pending.get(notification.data["requestId"] ?? "")
            : undefined;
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
              {request ? (
                <FriendRequestActions
                  request={request}
                  onDone={(result) => {
                    onAnswered(notification.id, result);
                  }}
                />
              ) : null}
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

"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { useSession } from "./session";
import { useLoad } from "./use-load";

/**
 * How often the unread numbers refresh while the tab is visible. Each check wakes the API and
 * the database (ADR-0037), so this stays at a minute; moving between pages refreshes at once.
 */
export const INBOX_REFRESH_MS = 60_000;

export interface InboxCounts {
  messages: number;
  notifications: number;
}

/**
 * Unread messages and notifications for the badges on the messages and bell icons. Refreshes
 * on every page change, when the tab comes back into view, and every minute while it is
 * visible. Zero while loading or if the inbox can't be reached.
 */
export function useInboxCounts(): InboxCounts {
  const { api, user } = useSession();
  const pathname = usePathname();
  const inbox = useLoad(
    () => (user ? api.inbox() : Promise.resolve(null)),
    `inbox-counts-${user?.uid ?? ""}`,
  );
  const { reload } = inbox;

  const shownPath = useRef(pathname);
  useEffect(() => {
    if (shownPath.current === pathname) return;
    shownPath.current = pathname;
    reload();
  }, [pathname, reload]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") reload();
    };
    const timer = window.setInterval(refresh, INBOX_REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [reload]);

  const data = inbox.status === "ready" ? inbox.data : null;
  return { messages: data?.unreadMessages ?? 0, notifications: data?.unreadNotifications ?? 0 };
}

/** The number shown on a badge: nothing for zero, "99+" past 99. */
export function badgeText(count: number): string | null {
  if (count <= 0) return null;
  return count > 99 ? "99+" : String(count);
}

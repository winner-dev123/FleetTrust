"use client";

import { copy, fill } from "@fleettrust/copy";
import { type ConversationDto, titleCase } from "@fleettrust/types";
import Link from "next/link";
import { useState } from "react";

import { EmptyState, ErrorNotice, Loading } from "@/components/feedback";
import { FriendRequestsPanel } from "@/components/friend-requests";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { EmptyBox } from "@/components/ui";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { initials, shortWhen } from "./chat-bits";
import styles from "./messages.module.css";

const t = copy.web.app.messages;

const cls = (name: string): string => styles[name] ?? "";

/**
 * Friend requests waiting for an answer, then your conversations as rows: avatar initials, title
 * and kind, the time, unread count.
 */
export default function MessagesPage() {
  const { api } = useSession();
  const conversations = useLoad(() => api.conversations(), "conversations");
  const [query, setQuery] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);

  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      <FriendRequestsPanel />
      {conversations.status === "loading" ? <Loading /> : null}
      {conversations.status === "error" ? (
        <ErrorNotice error={conversations.error} onRetry={conversations.reload} />
      ) : null}
      {conversations.status === "ready" ? (
        conversations.data.length === 0 ? (
          <EmptyState icon="message" title={t.emptyTitle}>
            <p>{t.emptyBody}</p>
          </EmptyState>
        ) : (
          <section className={cls("inbox")} aria-label={t.title}>
            <div className={cls("toolbar")}>
              <div className={cls("filters")} role="group" aria-label={t.show}>
                <button
                  type="button"
                  className={cls("filter")}
                  aria-pressed={!unreadOnly}
                  onClick={() => {
                    setUnreadOnly(false);
                  }}
                >
                  {t.all}
                </button>
                <button
                  type="button"
                  className={cls("filter")}
                  aria-pressed={unreadOnly}
                  onClick={() => {
                    setUnreadOnly(true);
                  }}
                >
                  {t.unreadOnly}
                </button>
              </div>
              <label className={cls("search")}>
                <span className="visually-hidden">{t.search}</span>
                <input
                  className="input"
                  type="search"
                  placeholder={t.search}
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                  }}
                />
                <Icon name="search" size={18} />
              </label>
            </div>
            <Rows
              conversations={conversations.data.filter(
                (conversation) =>
                  (!unreadOnly || conversation.unread > 0) &&
                  conversation.title.toLowerCase().includes(query.trim().toLowerCase()),
              )}
            />
          </section>
        )
      ) : null}
    </>
  );
}

function Rows({ conversations }: { conversations: readonly ConversationDto[] }) {
  if (conversations.length === 0) {
    return (
      <EmptyBox icon="search">
        <p>{t.noMatch}</p>
      </EmptyBox>
    );
  }
  const sorted = [...conversations].sort((a, b) =>
    (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? ""),
  );
  return (
    <ul className={cls("rows")}>
      {sorted.map((conversation) => {
        const unread = conversation.unread > 0;
        return (
          <li key={conversation.id}>
            <Link
              className={unread ? `${cls("row")} ${cls("rowUnread")}` : cls("row")}
              href={`/app/messages/${conversation.id}`}
            >
              <span className={cls("avatar")} aria-hidden="true">
                {initials(conversation.title)}
              </span>
              <span className={cls("text")}>
                <span className={cls("title")}>
                  {conversation.title}
                  {unread ? <span className={cls("dot")} aria-hidden="true" /> : null}
                </span>
                <span className={cls("detail")}>
                  {titleCase(conversation.kind)}
                  {conversation.muted ? ` · ${t.muted}` : ""}
                </span>
              </span>
              <span className={cls("side")}>
                {conversation.lastMessageAt ? (
                  <time dateTime={conversation.lastMessageAt}>
                    {shortWhen(conversation.lastMessageAt)}
                  </time>
                ) : null}
                {unread ? (
                  <span className={cls("count")}>
                    <span aria-hidden="true">{conversation.unread}</span>
                    <span className="visually-hidden">
                      {fill(t.unread, { count: conversation.unread })}
                    </span>
                  </span>
                ) : null}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

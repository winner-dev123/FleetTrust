"use client";

import { copy } from "@fleettrust/copy";
import { formatDate, localizeFixed, type MessageDto, titleCase } from "@fleettrust/types";
import { errorMessage } from "@fleettrust/sdk";
import Link from "next/link";
import { type SubmitEvent, use, useEffect, useRef, useState } from "react";

import { Button } from "@/components/button";
import { ErrorNotice, Loading } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { dayKey, initials, timeOfDay } from "../chat-bits";
import styles from "./conversation.module.css";

const t = copy.web.app.conversation;

const cls = (name: string): string => styles[name] ?? "";

const REFRESH_MS = 10_000;

/** A left-pointing arrow for the back link. */
function Back() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={22}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
      width={22}
    >
      <path d="M19 12H5M11 18l-6-6 6-6" />
    </svg>
  );
}

/** A paper plane, on the send button. */
function Send() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={22}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
      width={22}
    >
      <path d="M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5 21 3Z" />
    </svg>
  );
}

/**
 * A conversation as a chat card: header with the other side, bubbles grouped by day, and a
 * composer bar. New messages are fetched every few seconds (the realtime socket is used by the
 * mobile app; the web falls back to polling, ADR-0031).
 */
export default function ConversationPage(props: PageProps<"/app/messages/[id]">) {
  const { id } = use(props.params);
  const { api } = useSession();
  const thread = useLoad(async () => {
    const [conversation, page] = await Promise.all([
      api.conversation(id),
      api.messages(id, { limit: 50 }),
    ]);
    return { conversation, messages: page.items };
  }, `conversation-${id}`);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const { reload } = thread;
  const lastSeq = thread.status === "ready" ? (thread.data.messages.at(-1)?.seq ?? 0) : 0;

  useEffect(() => {
    const timer = window.setInterval(reload, REFRESH_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, [reload]);

  useEffect(() => {
    if (lastSeq > 0) void api.markConversationRead(id, lastSeq).catch(() => undefined);
  }, [api, id, lastSeq]);

  // Keep the newest message in view as messages arrive.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [lastSeq]);

  async function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (body.trim() === "") return;
    setBusy(true);
    setError(null);
    try {
      await api.sendMessage(id, { clientMessageId: crypto.randomUUID(), body: body.trim() });
      setBody("");
      reload();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  if (thread.status === "loading") return <Loading />;
  if (thread.status === "error") return <ErrorNotice error={thread.error} onRetry={reload} />;
  const { conversation, messages } = thread.data;
  const ordered = [...messages].sort((a, b) => a.seq - b.seq);

  return (
    <>
      <title>{`${conversation.title} · FleetTrust`}</title>
      <nav aria-label={copy.web.shell.breadcrumb}>
        <ol className={`page-header__crumbs ${cls("crumbs")}`}>
          <li>
            <Link href="/app/messages">{copy.web.app.messages.title}</Link>
          </li>
          <li aria-current="page">{conversation.title}</li>
        </ol>
      </nav>
      <div className={cls("chat")}>
        <header className={cls("head")}>
          <Link className={cls("back")} href="/app/messages">
            <Back />
            <span className="visually-hidden">{t.back}</span>
          </Link>
          <span className={cls("avatar")} aria-hidden="true">
            {initials(conversation.title)}
          </span>
          <div className={cls("who")}>
            <h1>{conversation.title}</h1>
            <p>{titleCase(conversation.kind)}</p>
          </div>
        </header>

        {conversation.warning ? (
          <p className={cls("warning")}>
            <Icon name="shield" size={18} />
            <span>{localizeFixed(conversation.warning)}</span>
          </p>
        ) : null}

        <div
          className={cls("scroll")}
          ref={listRef}
          tabIndex={0}
          role="region"
          aria-label={t.messages}
        >
          <ol className={cls("list")} aria-live="polite">
            {ordered.length === 0 ? <li className={cls("empty")}>{t.empty}</li> : null}
            {ordered.map((message, index) => {
              const previous = ordered[index - 1];
              const newDay = !previous || dayKey(previous.createdAt) !== dayKey(message.createdAt);
              return (
                <Bubble
                  key={message.id}
                  message={message}
                  day={newDay ? formatDate(message.createdAt) : null}
                  showName={conversation.kind !== "direct"}
                />
              );
            })}
          </ol>
        </div>

        {conversation.canSend ? (
          <form className={cls("composer")} onSubmit={(event) => void send(event)}>
            <div className={cls("bar")}>
              <label className="visually-hidden" htmlFor="chat-message">
                {t.message}
              </label>
              <textarea
                id="chat-message"
                className={cls("input")}
                placeholder={t.placeholder}
                required
                rows={1}
                maxLength={4000}
                value={body}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "chat-error" : undefined}
                onChange={(event) => {
                  setBody(event.target.value);
                }}
              />
              <Button type="submit" busy={busy} className={cls("send")}>
                <Send />
                <span className="visually-hidden">{t.send}</span>
              </Button>
            </div>
            {error ? (
              <p className={cls("error")} id="chat-error" role="alert">
                {error}
              </p>
            ) : null}
          </form>
        ) : (
          <p className={cls("closed")}>{t.cannotSend}</p>
        )}
      </div>
    </>
  );
}

function Bubble({
  message,
  day,
  showName,
}: {
  message: MessageDto;
  day: string | null;
  showName: boolean;
}) {
  const mine = message.sender.mine;
  return (
    <>
      {day ? (
        <li className={cls("day")}>
          <span>{day}</span>
        </li>
      ) : null}
      <li className={mine ? `${cls("message")} ${cls("mine")}` : cls("message")}>
        {mine ? null : (
          <span className={cls("bubbleAvatar")} aria-hidden="true">
            {initials(message.sender.name)}
          </span>
        )}
        <div className={cls("bubble")}>
          <p className={showName && !mine ? cls("sender") : "visually-hidden"}>
            {mine ? t.you : message.sender.name}
          </p>
          <p className={cls("body")}>
            {message.body ?? <em className={cls("removed")}>{t.removed}</em>}
          </p>
          {message.warnings.includes("payment_request") ? (
            <p className={cls("payment")}>
              <Icon name="alert" size={16} />
              {t.paymentWarning}
            </p>
          ) : null}
          <time className={cls("time")} dateTime={message.createdAt}>
            {timeOfDay(message.createdAt)}
          </time>
        </div>
      </li>
    </>
  );
}

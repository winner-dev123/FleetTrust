"use client";

import { copy, fill } from "@fleettrust/copy";
import {
  type ConversationDto,
  formatDate,
  localizeFixed,
  type MessageDto,
  titleCase,
} from "@fleettrust/types";
import { errorMessage, RealtimeClient } from "@fleettrust/sdk";
import Link from "next/link";
import { type SubmitEvent, use, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/button";
import { ErrorNotice, Loading } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { webEnv } from "@/env";
import { firebaseAuth } from "@/lib/firebase";
import { browserSocket, realtimeUrl } from "@/lib/realtime";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { dayKey, initials, timeOfDay } from "../chat-bits";
import styles from "./conversation.module.css";

const t = copy.web.app.conversation;

const cls = (name: string): string => styles[name] ?? "";

/** Polling, only while the realtime socket is not live (blocked, offline, reconnecting). */
const REFRESH_MS = 10_000;
/** "… is typing" disappears this long after the last signal (they repeat every few seconds). */
const TYPING_SHOWN_MS = 6_000;

/** A message on its way: shown at once, replaced by the stored one when the API answers. */
interface Pending {
  clientMessageId: string;
  body: string;
}

/** Loaded and live messages together: one per id (the newest version), in seq order. */
function merge(loaded: readonly MessageDto[], arrived: readonly MessageDto[]): MessageDto[] {
  const byId = new Map<string, MessageDto>();
  for (const message of [...loaded, ...arrived]) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => a.seq - b.seq);
}

/** Who is typing, in words: the name in groups, otherwise the other side (the title). */
function typingText(conversation: ConversationDto, name: string | null): string {
  if (name !== null) return fill(t.typing, { name });
  return conversation.kind === "group"
    ? t.someoneTyping
    : fill(t.typing, { name: conversation.title });
}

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
 * composer bar. Messages and "typing" arrive over the realtime socket (ADR-0024); while it is
 * not live the page polls instead (ADR-0031). A sent message shows at once, marked "Sending…",
 * until the API confirms it.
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
  const [arrived, setArrived] = useState<MessageDto[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [typing, setTyping] = useState<{ name: string | null } | null>(null);
  const [live, setLive] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const realtime = useRef<RealtimeClient | null>(null);
  const { reload } = thread;
  const loaded = thread.status === "ready" ? thread.data.messages : null;
  const ordered = useMemo(() => merge(loaded ?? [], arrived), [loaded, arrived]);
  const lastSeq = ordered.at(-1)?.seq ?? 0;
  const ready = loaded !== null;
  const watchFrom = useRef(0);
  useEffect(() => {
    watchFrom.current = lastSeq;
  });

  // The realtime socket, from the first load on: new messages, edits and "typing".
  useEffect(() => {
    if (!ready) return;
    let typingTimer: number | undefined;
    const client = new RealtimeClient({
      url: realtimeUrl(webEnv.apiUrl),
      token: async () => (await firebaseAuth().currentUser?.getIdToken()) ?? null,
      createSocket: browserSocket,
      onMessage: (_, message) => {
        setArrived((list) => [...list, message]);
        if (!message.sender.mine) setTyping(null);
      },
      onMessageUpdated: (_, message) => {
        setArrived((list) => [...list, message]);
      },
      onTruncated: reload,
      onTyping: (_, name) => {
        setTyping({ name });
        window.clearTimeout(typingTimer);
        typingTimer = window.setTimeout(() => {
          setTyping(null);
        }, TYPING_SHOWN_MS);
      },
      onStatus: (status) => {
        setLive(status === "live");
      },
    });
    realtime.current = client;
    const stop = client.watch(id, watchFrom.current);
    const onVisibility = () => {
      client.setForeground(document.visibilityState === "visible");
    };
    const onOnline = () => {
      client.setOnline(true);
    };
    const onOffline = () => {
      client.setOnline(false);
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.clearTimeout(typingTimer);
      stop();
      client.close();
      realtime.current = null;
    };
  }, [id, ready, reload]);

  // Polling only while the socket isn't live.
  useEffect(() => {
    if (live) return;
    const timer = window.setInterval(reload, REFRESH_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, [live, reload]);

  useEffect(() => {
    if (lastSeq > 0) void api.markConversationRead(id, lastSeq).catch(() => undefined);
  }, [api, id, lastSeq]);

  // Keep the newest message in view as messages arrive, are sent, or someone starts typing.
  const typingShown = typing !== null;
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [lastSeq, pending.length, typingShown]);

  async function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = body.trim();
    if (text === "") return;
    const clientMessageId = crypto.randomUUID();
    setPending((list) => [...list, { clientMessageId, body: text }]);
    setBody("");
    setError(null);
    try {
      const message = await api.sendMessage(id, { clientMessageId, body: text });
      setArrived((list) => [...list, message]);
    } catch (failure) {
      setError(errorMessage(failure));
      // Give the text back, unless something new was typed meanwhile.
      setBody((current) => (current === "" ? text : current));
    } finally {
      setPending((list) => list.filter((item) => item.clientMessageId !== clientMessageId));
    }
  }

  if (thread.status === "loading") return <Loading />;
  if (thread.status === "error") return <ErrorNotice error={thread.error} onRetry={reload} />;
  const { conversation } = thread.data;
  const waiting = pending.filter(
    (item) => !ordered.some((message) => message.clientMessageId === item.clientMessageId),
  );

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
            {ordered.length === 0 && waiting.length === 0 ? (
              <li className={cls("empty")}>{t.empty}</li>
            ) : null}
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
            {waiting.map((item) => (
              <li key={item.clientMessageId} className={`${cls("message")} ${cls("mine")}`}>
                <div className={`${cls("bubble")} ${cls("sending")}`}>
                  <p className="visually-hidden">{t.you}</p>
                  <p className={cls("body")}>{item.body}</p>
                  <span className={cls("time")}>{t.sending}</span>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <p className={cls("typing")} aria-live="polite">
          {typing ? (
            <>
              <span className={cls("dots")} aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              {typingText(conversation, typing.name)}
            </>
          ) : null}
        </p>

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
                  if (event.target.value.trim() !== "") realtime.current?.typing(id);
                }}
              />
              <Button type="submit" className={cls("send")}>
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

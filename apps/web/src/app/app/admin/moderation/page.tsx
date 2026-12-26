"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import { errorMessage } from "@fleettrust/sdk";
import {
  formatDateTime,
  type ModerationQueueItem,
  REPORT_TARGET_TYPES,
  type ReportTargetType,
  titleCase,
} from "@fleettrust/types";
import Link from "next/link";
import { useState } from "react";

import { Button, ButtonLink } from "@/components/button";
import { TextArea, TextField } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { EmptyBox, StatCard, StatGrid } from "@/components/ui";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { CardHead, cx, ExtraIcon } from "../admin-ui";

const t = copy.web.admin.moderation;

/** Trust and safety moderators: reported content, members and appeals. */
export default function ModerationPage() {
  const { api } = useSession();
  const queue = useLoad(() => api.moderationQueue(), "moderation-queue");
  const appeals = useLoad(() => api.moderationAppeals({ status: "open" }), "moderation-appeals");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [type, setType] = useState<ReportTargetType | "all">("all");
  const [query, setQuery] = useState("");

  async function decide(appealId: string, outcome: "upheld" | "overturned") {
    setMessage(null);
    try {
      await api.decideAppeal(appealId, { outcome, reason: reason.trim() });
      setMessage({
        ok: true,
        text: outcome === "overturned" ? t.accepted : t.refused,
      });
      setReason("");
      appeals.reload();
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    }
  }

  const items: readonly ModerationQueueItem[] = queue.status === "ready" ? queue.data : [];
  const typesPresent = REPORT_TARGET_TYPES.filter((value) =>
    items.some((item) => item.targetType === value),
  );
  const needle = query.trim().toLowerCase();
  const visible = items.filter(
    (item) =>
      (type === "all" || item.targetType === type) &&
      (needle === "" || item.title.toLowerCase().includes(needle)),
  );
  const openReports = items.reduce((sum, item) => sum + item.openReports, 0);

  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      {message ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}

      {queue.status === "ready" ? (
        <StatGrid label={t.atAGlance}>
          <StatCard label={t.waitingStat} value={items.length} icon="inbox" />
          <StatCard label={t.reportsStat} value={openReports} icon="flag" tone="caution" />
          <StatCard
            label={t.articlesStat}
            value={items.filter((item) => item.targetType === "article").length}
            icon="file"
            tone="neutral"
          />
          <StatCard
            label={t.appealsStat}
            value={appeals.status === "ready" ? appeals.data.length : "…"}
            icon="clock"
            tone="good"
          />
        </StatGrid>
      ) : null}

      <section className={cx("tableCard")} aria-labelledby="moderation-queue">
        <div className={cx("tableHead")}>
          <h2 id="moderation-queue">
            {t.queue}
            {queue.status === "ready" ? <span className={cx("count")}>{items.length}</span> : null}
          </h2>
          {queue.status === "ready" && items.length > 0 ? (
            <div className={cx("tableTools")}>
              <TextField
                label={t.search}
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                }}
              />
            </div>
          ) : null}
        </div>
        {queue.status === "ready" && typesPresent.length > 1 ? (
          <div style={{ padding: "0 18px 8px" }}>
            <ul className={cx("tabs")} aria-label={t.filterType}>
              {(["all", ...typesPresent] as const).map((value) => (
                <li key={value}>
                  <button
                    type="button"
                    className={cx("tab")}
                    aria-pressed={type === value}
                    onClick={() => {
                      setType(value);
                    }}
                  >
                    {value === "all" ? t.allItems : titleCase(value)}
                    <span className={cx("tabCount")}>
                      {value === "all"
                        ? items.length
                        : items.filter((item) => item.targetType === value).length}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {queue.status === "loading" ? (
          <div className={cx("tableEmpty")}>
            <Loading />
          </div>
        ) : null}
        {queue.status === "error" ? (
          <div className={cx("tableEmpty")}>
            <ErrorNotice error={queue.error} onRetry={queue.reload} />
          </div>
        ) : null}
        {queue.status === "ready" && items.length === 0 ? (
          <div className={cx("tableEmpty")}>
            <EmptyBox icon="check">
              <p>{t.nothingWaiting}</p>
            </EmptyBox>
          </div>
        ) : null}
        {queue.status === "ready" && items.length > 0 ? (
          <>
            <div className="table-wrap" tabIndex={0} role="region" aria-label={t.queue}>
              <table className="table">
                <caption className="visually-hidden">{t.caption}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t.content}</th>
                    <th scope="col">{t.type}</th>
                    <th scope="col">{t.status}</th>
                    <th scope="col">{t.waiting}</th>
                    <th scope="col">{t.reasons}</th>
                    <th scope="col">
                      <span className="visually-hidden">{t.actions}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((item) => {
                    const href = `/app/admin/moderation/${item.targetType}/${item.targetId}`;
                    return (
                      <tr key={`${item.targetType}-${item.targetId}`}>
                        <td>
                          <span className={cx("cellMain")}>
                            <Link href={href}>{item.title}</Link>
                            <span className={cx("cellSub")}>
                              {plural(item.openReports, t.reportCount)}
                            </span>
                          </span>
                        </td>
                        <td>
                          <Badge tone="caution">{titleCase(item.targetType)}</Badge>
                        </td>
                        <td>
                          <Badge>{titleCase(item.status)}</Badge>
                        </td>
                        <td className={cx("nowrap")}>{formatDateTime(item.waitingSince)}</td>
                        <td>
                          <span className={cx("roleName")} style={{ fontWeight: 400 }}>
                            {item.reasons.map(titleCase).join(", ")}
                          </span>
                        </td>
                        <td>
                          <ButtonLink variant="secondary" href={href}>
                            <ExtraIcon name="eye" size={18} />
                            {t.review}
                            <span className="visually-hidden">: {item.title}</span>
                          </ButtonLink>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {visible.length === 0 ? (
              <div className={cx("tableEmpty")}>
                <EmptyBox icon="search">
                  <p>{t.noMatches}</p>
                </EmptyBox>
              </div>
            ) : null}
            <p className={cx("tableFoot")}>
              {plural(items.length, t.showing, { shown: visible.length })}
            </p>
          </>
        ) : null}
      </section>

      <section className={cx("card")} aria-labelledby="moderation-appeals">
        <CardHead
          id="moderation-appeals"
          icon="clock"
          title={
            <>
              {t.openAppeals}
              {appeals.status === "ready" ? (
                <span className={cx("count")}>{appeals.data.length}</span>
              ) : null}
            </>
          }
          subtitle={t.appealsIntro}
        />
        {appeals.status === "loading" ? <Loading /> : null}
        {appeals.status === "error" ? (
          <ErrorNotice error={appeals.error} onRetry={appeals.reload} />
        ) : null}
        {appeals.status === "ready" && appeals.data.length === 0 ? (
          <EmptyBox icon="check">
            <p>{t.noAppeals}</p>
          </EmptyBox>
        ) : null}
        {appeals.status === "ready" && appeals.data.length > 0 ? (
          <>
            <TextArea
              label={t.reason}
              hint={t.reasonHint}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
              }}
            />
            <ul className={cx("appeals")}>
              {appeals.data.map((appeal) => (
                <li key={appeal.id} className={cx("appeal")}>
                  <p>{appeal.statement}</p>
                  <p className={cx("appealMeta")}>
                    <Badge tone="caution">
                      {fill(t.appealKind, { kind: titleCase(appeal.kind) })}
                    </Badge>
                    <span>{fill(t.filed, { time: formatDateTime(appeal.createdAt) })}</span>
                    <Link href={`/app/admin/moderation/user/${appeal.userId}`}>
                      {t.memberHistory}
                      <Icon name="next" size={14} />
                    </Link>
                  </p>
                  <div className={cx("formActions")}>
                    <Button
                      disabled={reason.trim().length < 3}
                      onClick={() => void decide(appeal.id, "overturned")}
                    >
                      {t.accept}
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={reason.trim().length < 3}
                      onClick={() => void decide(appeal.id, "upheld")}
                    >
                      {t.keep}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>
    </>
  );
}

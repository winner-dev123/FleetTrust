"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import { errorMessage } from "@fleettrust/sdk";
import { formatDateTime, titleCase } from "@fleettrust/types";
import Link from "next/link";
import { useState } from "react";

import { Button, ButtonLink } from "@/components/button";
import { ConfirmAction } from "@/components/confirm-action";
import { TextArea, TextField } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { PageHeader } from "@/components/layout";
import { EmptyBox } from "@/components/ui";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { CardHead, cx, ExtraIcon } from "../admin-ui";

const t = copy.web.admin.verification;

const STATUSES = ["submitted", "changes_requested", "approved", "rejected", "withdrawn"] as const;

/** Verification reviewers: the case queue, appeals, badge revocation and the document purge. */
export default function VerificationPage() {
  const { api } = useSession();
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("submitted");
  const queue = useLoad(() => api.reviewQueue(status), `review-queue-${status}`);
  const appeals = useLoad(() => api.reviewAppeals("open"), "review-appeals");
  const [badgeId, setBadgeId] = useState("");
  const [revokeReason, setRevokeReason] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [appealReason, setAppealReason] = useState("");

  async function decideAppeal(id: string, decision: "uphold" | "overturn") {
    setMessage(null);
    try {
      await api.decideReviewAppeal(id, decision, appealReason.trim());
      setMessage({
        ok: true,
        text: decision === "overturn" ? t.accepted : t.refused,
      });
      setAppealReason("");
      appeals.reload();
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    }
  }

  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      {message ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}

      <section className={cx("tableCard")} aria-labelledby="review-cases">
        <div className={cx("tableHead")}>
          <h2 id="review-cases">
            {t.cases}
            {queue.status === "ready" ? (
              <span className={cx("count")}>{queue.data.length}</span>
            ) : null}
          </h2>
        </div>
        <div style={{ padding: "0 18px 8px" }}>
          <ul className={cx("tabs")} aria-label={t.show}>
            {STATUSES.map((value) => (
              <li key={value}>
                <button
                  type="button"
                  className={cx("tab")}
                  aria-pressed={status === value}
                  onClick={() => {
                    setStatus(value);
                  }}
                >
                  {titleCase(value)}
                </button>
              </li>
            ))}
          </ul>
        </div>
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
        {queue.status === "ready" && queue.data.length === 0 ? (
          <div className={cx("tableEmpty")}>
            <EmptyBox icon="shield">
              <p>{t.nothingHere}</p>
            </EmptyBox>
          </div>
        ) : null}
        {queue.status === "ready" && queue.data.length > 0 ? (
          <div className="table-wrap" tabIndex={0} role="region" aria-label={t.cases}>
            <table className="table">
              <caption className="visually-hidden">{t.cases}</caption>
              <thead>
                <tr>
                  <th scope="col">{t.badgeColumn}</th>
                  <th scope="col">{t.subjectColumn}</th>
                  <th scope="col">{t.documentsColumn}</th>
                  <th scope="col">{t.submittedColumn}</th>
                  <th scope="col">{t.statusColumn}</th>
                  <th scope="col">
                    <span className="visually-hidden">{t.actionsColumn}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {queue.data.map((c) => {
                  const href = `/app/admin/verification/${c.id}`;
                  const name = fill(t.caseLink, {
                    badge: titleCase(c.badgeType),
                    type: c.subject.type,
                    id: c.subject.id.slice(0, 8),
                  });
                  return (
                    <tr key={c.id}>
                      <td>
                        <span className={cx("cellMain")}>
                          <Link href={href}>{titleCase(c.badgeType)}</Link>
                          <span className={cx("cellSub")}>{c.id.slice(0, 8)}</span>
                        </span>
                      </td>
                      <td>
                        <span className={cx("cellMain")}>
                          <strong>{titleCase(c.subject.type)}</strong>
                          <span className={cx("cellSub")}>{c.subject.id.slice(0, 8)}</span>
                        </span>
                      </td>
                      <td>{plural(c.documents.length, t.documentCount)}</td>
                      <td className={cx("nowrap")}>{formatDateTime(c.submittedAt)}</td>
                      <td>
                        <Badge tone={c.status === "submitted" ? "caution" : "neutral"}>
                          {titleCase(c.status)}
                        </Badge>
                      </td>
                      <td>
                        <ButtonLink variant="secondary" href={href}>
                          <ExtraIcon name="eye" size={18} />
                          {t.review}
                          <span className="visually-hidden">: {name}</span>
                        </ButtonLink>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <section className={cx("card")} aria-labelledby="review-appeals">
        <CardHead
          id="review-appeals"
          icon="clock"
          title={
            <>
              {t.openAppeals}
              {appeals.status === "ready" ? (
                <span className={cx("count")}>{appeals.data.length}</span>
              ) : null}
            </>
          }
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
              label={t.appealReason}
              hint={t.appealReasonHint}
              value={appealReason}
              onChange={(event) => {
                setAppealReason(event.target.value);
              }}
            />
            <ul className={cx("appeals")}>
              {appeals.data.map((appeal) => (
                <li key={appeal.id} className={cx("appeal")}>
                  <p>{appeal.statement}</p>
                  <p className={cx("appealMeta")}>
                    <Badge tone="caution">
                      {appeal.caseId
                        ? fill(t.appealCase, { id: appeal.caseId.slice(0, 8) })
                        : fill(t.appealBadge, { id: appeal.badgeId?.slice(0, 8) ?? "" })}
                    </Badge>
                    <span>{fill(t.filed, { time: formatDateTime(appeal.createdAt) })}</span>
                    {appeal.caseId ? (
                      <Link href={`/app/admin/verification/${appeal.caseId}`}>{t.openCase}</Link>
                    ) : null}
                  </p>
                  <div className={cx("formActions")}>
                    <Button
                      disabled={appealReason.trim().length < 3}
                      onClick={() => void decideAppeal(appeal.id, "overturn")}
                    >
                      {t.accept}
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={appealReason.trim().length < 3}
                      onClick={() => void decideAppeal(appeal.id, "uphold")}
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

      <div className={cx("columns")}>
        <section className={cx("card")} aria-labelledby="review-revoke">
          <CardHead
            id="review-revoke"
            icon="shield"
            title={t.revokeTitle}
            subtitle={t.revokeIntro}
          />
          <TextField
            label={t.badgeId}
            value={badgeId}
            onChange={(event) => {
              setBadgeId(event.target.value);
            }}
          />
          <TextArea
            label={t.reason}
            hint={t.reasonHint}
            value={revokeReason}
            onChange={(event) => {
              setRevokeReason(event.target.value);
            }}
          />
          {badgeId.trim() && revokeReason.trim().length >= 3 ? (
            <div>
              <ConfirmAction
                label={t.revoke}
                phrase="REVOKE"
                consequence={t.revokeConsequence}
                onConfirm={async () => {
                  await api.revokeBadge(badgeId.trim(), revokeReason.trim(), "badge.revoke");
                  setMessage({ ok: true, text: t.revoked });
                  setBadgeId("");
                  setRevokeReason("");
                }}
              />
            </div>
          ) : (
            <p className="small muted">{t.revokeHint}</p>
          )}
        </section>

        <section className={cx("card")} aria-labelledby="review-retention">
          <CardHead
            id="review-retention"
            extra="doc"
            tone="neutral"
            title={t.retention}
            subtitle={t.retentionIntro}
          />
          <div>
            <ConfirmAction
              label={t.purge}
              phrase="PURGE"
              consequence={t.purgeConsequence}
              onConfirm={async () => {
                const { purged } = await api.purgeExpiredDocuments("verification.purge");
                setMessage({ ok: true, text: plural(purged, t.purged) });
              }}
            />
          </div>
        </section>
      </div>
    </>
  );
}

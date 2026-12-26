"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import { errorMessage } from "@fleettrust/sdk";
import { formatDateTime, titleCase } from "@fleettrust/types";
import { type SubmitEvent, use, useState } from "react";

import { Button } from "@/components/button";
import { SelectField, TextArea } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { PageHeader } from "@/components/layout";
import { EmptyBox } from "@/components/ui";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { CardHead, cx, Disc, ExtraIcon } from "../../admin-ui";

const t = copy.web.admin.reviewCase;

type Decision = "approve" | "reject" | "request_changes";
const DECISIONS: readonly { value: Decision; label: string }[] = [
  {
    value: "approve",
    get label() {
      return t.approve;
    },
  },
  {
    value: "request_changes",
    get label() {
      return t.requestChanges;
    },
  },
  {
    value: "reject",
    get label() {
      return t.reject;
    },
  },
];

/** "application/pdf" → "PDF", "image/jpeg" → "JPEG". */
function formatName(contentType: string | null): string | null {
  if (!contentType) return null;
  const sub = contentType.split("/")[1] ?? contentType;
  return sub.toUpperCase();
}

function fileSize(bytes: number | null): string | null {
  if (bytes === null) return null;
  if (bytes < 1024) return `${String(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** One verification case: documents (opened through single-use, audited links) and the decision. */
export default function ReviewCasePage(props: PageProps<"/app/admin/verification/[caseId]">) {
  const { caseId } = use(props.params);
  const { api } = useSession();
  const reviewCase = useLoad(() => api.reviewCase(caseId), `review-case-${caseId}`);
  const [decision, setDecision] = useState<Decision>("approve");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (reviewCase.status === "loading") return <Loading />;
  if (reviewCase.status === "error")
    return <ErrorNotice error={reviewCase.error} onRetry={reviewCase.reload} />;
  const data = reviewCase.data;
  const decidable = data.status === "submitted";
  const badge = titleCase(data.badgeType);

  async function openDocument(documentId: string) {
    try {
      const { url } = await api.documentAccess(documentId);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    }
  }

  async function decide(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const body =
        decision === "approve"
          ? { decision, ...(reason.trim() ? { note: reason.trim() } : {}) }
          : { decision, reason: reason.trim() };
      reviewCase.setData(await api.decideReviewCase(caseId, body));
      setMessage({ ok: true, text: t.recorded });
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title={fill(t.title, { badge })}
        crumbs={[{ href: "/app/admin/verification", label: t.back }, { label: badge }]}
        description={fill(t.description, {
          type: titleCase(data.subject.type),
          id: data.subject.id,
          time: formatDateTime(data.submittedAt),
        })}
      />
      {message ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}

      <div className={cx("split", "splitNarrow")}>
        <section className={cx("card")} aria-labelledby="case-facts">
          <CardHead id="case-facts" icon="file" title={t.details} />
          <dl className={cx("facts")}>
            <dt>{t.caseId}</dt>
            <dd>
              <code>{data.id}</code>
            </dd>
            <dt>{t.subject}</dt>
            <dd>
              {titleCase(data.subject.type)}
              <span className="small muted" style={{ display: "block" }}>
                <code>{data.subject.id}</code>
              </span>
            </dd>
            <dt>{t.badge}</dt>
            <dd>{badge}</dd>
            <dt>{t.submitted}</dt>
            <dd>{formatDateTime(data.submittedAt)}</dd>
            <dt>{t.status}</dt>
            <dd>
              <Badge tone={decidable ? "caution" : "neutral"}>{titleCase(data.status)}</Badge>
            </dd>
            {data.renewsBadgeId ? (
              <>
                <dt>{t.renews}</dt>
                <dd>
                  <code>{data.renewsBadgeId}</code>
                </dd>
              </>
            ) : null}
            {data.appeal ? (
              <>
                <dt>{t.appeal}</dt>
                <dd>
                  <Badge tone="caution">{titleCase(data.appeal.status)}</Badge>
                </dd>
              </>
            ) : null}
          </dl>
        </section>

        <section className={cx("card")} aria-labelledby="case-documents">
          <CardHead
            id="case-documents"
            extra="doc"
            title={t.documents}
            subtitle={t.documentsNote}
            end={
              <span className={cx("count")}>{plural(data.documents.length, t.documentCount)}</span>
            }
          />
          {data.documents.length === 0 ? (
            <EmptyBox>
              <p>{t.noDocuments}</p>
            </EmptyBox>
          ) : (
            <ul className={cx("docs")}>
              {data.documents.map((doc) => (
                <li key={doc.id} className={cx("doc")}>
                  <span className={cx("docThumb")} aria-hidden="true">
                    <ExtraIcon name="doc" size={40} />
                  </span>
                  <div className={cx("docBody")}>
                    <strong>{titleCase(doc.kind)}</strong>
                    <span>
                      {[formatName(doc.contentType), fileSize(doc.size)]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </span>
                    <span className="cluster" style={{ gap: 6 }}>
                      <Badge tone={doc.status === "available" ? "verified" : "neutral"}>
                        {titleCase(doc.status)}
                      </Badge>
                      {doc.scanResult ? (
                        <Badge>{fill(t.scan, { result: doc.scanResult })}</Badge>
                      ) : null}
                    </span>
                    {doc.status === "available" ? (
                      <div>
                        <Button variant="secondary" onClick={() => void openDocument(doc.id)}>
                          <ExtraIcon name="eye" size={18} />
                          {fill(t.view, { kind: titleCase(doc.kind) })}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className={cx("decisionBar")} aria-labelledby="case-decision">
        <Disc icon="shield" size="large" tone={decidable ? "primary" : "neutral"} />
        <div className={cx("decisionText")}>
          <h2 id="case-decision">{t.decision}</h2>
          <p>{decidable ? t.decisionIntro : t.decidedIntro}</p>
        </div>
        {decidable ? (
          <form className={cx("decisionForm")} onSubmit={(event) => void decide(event)}>
            <div className={cx("fieldRow")} style={{ alignItems: "start" }}>
              <SelectField
                label={t.decision}
                options={DECISIONS}
                value={decision}
                onChange={(event) => {
                  setDecision(
                    DECISIONS.find((d) => d.value === event.target.value)?.value ?? "approve",
                  );
                }}
              />
              <TextArea
                label={decision === "approve" ? t.note : t.reason}
                maxLength={1000}
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value);
                }}
              />
            </div>
            <div className={cx("formActions")} style={{ justifyContent: "flex-end" }}>
              <Button
                type="submit"
                large
                busy={busy}
                disabled={decision !== "approve" && reason.trim().length < 3}
              >
                {t.record}
              </Button>
            </div>
          </form>
        ) : (
          <div className={cx("decisionForm")}>
            <Notice>
              <p>
                {data.decisionReason
                  ? fill(t.decidedWithReason, {
                      time: formatDateTime(data.decidedAt),
                      reason: data.decisionReason,
                    })
                  : fill(t.decided, { time: formatDateTime(data.decidedAt) })}
              </p>
            </Notice>
          </div>
        )}
      </section>
    </>
  );
}

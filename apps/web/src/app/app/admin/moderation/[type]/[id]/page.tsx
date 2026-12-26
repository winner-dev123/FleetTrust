"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import { errorMessage } from "@fleettrust/sdk";
import {
  formatDateTime,
  REPORT_TARGET_TYPES,
  type ReportTargetType,
  titleCase,
} from "@fleettrust/types";
import { type SubmitEvent, use, useState } from "react";

import { Button } from "@/components/button";
import { SelectField, TextArea, TextField } from "@/components/field";
import { Badge, EmptyState, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { PageHeader } from "@/components/layout";
import { EmptyBox } from "@/components/ui";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { CardHead, cx, Disc } from "../../../admin-ui";

const t = copy.web.admin.moderationCase;

type Decision = "approve" | "reject" | "hide" | "restore" | "dismiss-reports";
const DECISION_LABELS: Record<Decision, string> = {
  get approve() {
    return t.approve;
  },
  get reject() {
    return t.reject;
  },
  get hide() {
    return t.hide;
  },
  get restore() {
    return t.restore;
  },
  get "dismiss-reports"() {
    return t.dismissReports;
  },
};

/** A member's standing: sanctions, appeals and decisions about their content. */
function MemberPanel({ userId }: { userId: string }) {
  const { api } = useSession();
  const history = useLoad(() => api.memberHistory(userId), `member-history-${userId}`);
  const [kind, setKind] = useState<"warning" | "suspension">("warning");
  const [reason, setReason] = useState("");
  const [days, setDays] = useState("7");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function sanction(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    try {
      await api.sanctionMember(
        userId,
        kind === "warning"
          ? { kind, reason: reason.trim() }
          : { kind, reason: reason.trim(), days: days.trim() === "" ? null : Number(days) },
      );
      setMessage({
        ok: true,
        text: kind === "warning" ? t.warningRecorded : t.suspended,
      });
      setReason("");
      history.reload();
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    }
  }

  if (history.status === "loading") return <Loading />;
  if (history.status === "error")
    return <ErrorNotice error={history.error} onRetry={history.reload} />;
  const data = history.data;
  return (
    <section className={cx("card")} aria-labelledby="member-standing">
      <CardHead
        id="member-standing"
        icon="user"
        title={t.standing}
        subtitle={fill(t.standingLine, {
          status: titleCase(data.status),
          powerUser: titleCase(data.powerUser),
        })}
      />
      {message ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}
      <h3 className="card__title">{t.sanctions}</h3>
      {data.sanctions.length === 0 ? (
        <p className="small muted">{t.none}</p>
      ) : (
        <ul className={cx("timeline")}>
          {data.sanctions.map((s) => (
            <li key={s.id}>
              <Disc icon="alert" size="small" tone={s.liftedAt ? "neutral" : "caution"} />
              <span className={cx("timelineText")} style={{ flex: 1 }}>
                <strong>{titleCase(s.kind)}</strong>
                <span>{s.reason}</span>
                <span>
                  {[
                    s.endsAt
                      ? fill(t.fromUntil, {
                          start: formatDateTime(s.startsAt),
                          end: formatDateTime(s.endsAt),
                        })
                      : formatDateTime(s.startsAt),
                    s.liftedAt ? fill(t.lifted, { time: formatDateTime(s.liftedAt) }) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              {s.kind === "suspension" && !s.liftedAt ? (
                <Button
                  variant="ghost"
                  onClick={() =>
                    void api
                      .liftSanction(s.id, t.liftReason)
                      .then(history.reload, (failure: unknown) => {
                        setMessage({ ok: false, text: errorMessage(failure) });
                      })
                  }
                >
                  {t.lift}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <form className="stack" onSubmit={(event) => void sanction(event)}>
        <h3 className="card__title">{t.newSanction}</h3>
        <SelectField
          label={t.kind}
          options={[
            { value: "warning", label: t.warning },
            { value: "suspension", label: t.suspension },
          ]}
          value={kind}
          onChange={(event) => {
            setKind(event.target.value === "suspension" ? "suspension" : "warning");
          }}
        />
        {kind === "suspension" ? (
          <TextField
            label={t.days}
            hint={t.daysHint}
            type="number"
            min={1}
            max={365}
            value={days}
            onChange={(event) => {
              setDays(event.target.value);
            }}
          />
        ) : null}
        <TextArea
          label={t.reason}
          hint={t.sanctionReasonHint}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
          }}
        />
        <div>
          <Button type="submit" disabled={reason.trim().length < 3}>
            {kind === "suspension" ? t.suspend : t.recordWarning}
          </Button>
        </div>
      </form>
    </section>
  );
}

/** One reported item: what was reported, by how many, and the decision. */
export default function ModerationCasePage(props: PageProps<"/app/admin/moderation/[type]/[id]">) {
  const params = use(props.params);
  const type = REPORT_TARGET_TYPES.find((value) => value === params.type);
  const { api } = useSession();
  const moderationCase = useLoad(
    () => (type ? api.moderationCase(type, params.id) : Promise.reject(new Error("unknown type"))),
    `moderation-case-${params.type}-${params.id}`,
  );
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  if (!type) return <EmptyState title={t.notFound} />;
  if (moderationCase.status === "loading") return <Loading />;
  if (moderationCase.status === "error")
    return <ErrorNotice error={moderationCase.error} onRetry={moderationCase.reload} />;
  const data = moderationCase.data;
  const decisions: Decision[] =
    type === "user"
      ? ["dismiss-reports"]
      : ["approve", "reject", "hide", "restore", "dismiss-reports"];

  async function decide(decision: Decision, target: ReportTargetType) {
    setMessage(null);
    try {
      moderationCase.setData(
        await api.moderate(target, params.id, decision, reason.trim() || null),
      );
      setMessage({ ok: true, text: fill(t.done, { decision: DECISION_LABELS[decision] }) });
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    }
  }

  return (
    <>
      <PageHeader
        title={data.title}
        crumbs={[{ href: "/app/admin/moderation", label: t.back }, { label: data.title }]}
        description={
          <span className="cluster">
            <Badge tone="caution">{titleCase(type)}</Badge>
            <Badge>{titleCase(data.status)}</Badge>
            <span>{plural(data.reports.length, t.reportCount)}</span>
          </span>
        }
      />
      {message ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}

      <div className={cx("split")}>
        <div className={cx("splitMain")}>
          {data.text ? (
            <section className={cx("card")} aria-labelledby="moderation-content">
              <CardHead id="moderation-content" icon="file" title={t.content} />
              <p className={cx("content")}>{data.text}</p>
            </section>
          ) : null}

          <section className={cx("tableCard")} aria-labelledby="moderation-reports">
            <div className={cx("tableHead")}>
              <h2 id="moderation-reports">{fill(t.reports, { count: data.reports.length })}</h2>
            </div>
            {data.reports.length === 0 ? (
              <div className={cx("tableEmpty")}>
                <EmptyBox icon="flag">
                  <p>{t.none}</p>
                </EmptyBox>
              </div>
            ) : (
              <div className="table-wrap" tabIndex={0} role="region" aria-label={t.reportsTable}>
                <table className="table">
                  <caption className="visually-hidden">{t.reportsTable}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t.reason}</th>
                      <th scope="col">{t.reportStatus}</th>
                      <th scope="col">{t.received}</th>
                      <th scope="col">{t.details}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.reports.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <Badge tone="caution">{titleCase(r.reason)}</Badge>
                        </td>
                        <td>
                          <Badge tone={r.status === "open" ? "caution" : "neutral"}>
                            {titleCase(r.status)}
                          </Badge>
                        </td>
                        <td className={cx("nowrap")}>{formatDateTime(r.createdAt)}</td>
                        <td>{r.details ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className={cx("card")} aria-labelledby="moderation-decision">
            <CardHead id="moderation-decision" icon="shield" title={t.decision} />
            <TextArea
              label={t.reason}
              hint={t.decisionHint}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
              }}
            />
            <div className={cx("formActions")}>
              {decisions.map((d) => (
                <Button
                  key={d}
                  variant={d === "approve" ? "primary" : "secondary"}
                  onClick={() => void decide(d, type)}
                >
                  {DECISION_LABELS[d]}
                </Button>
              ))}
            </div>
            <h3 className="card__title">{t.history}</h3>
            {data.actions.length === 0 ? (
              <p className="small muted">{t.none}</p>
            ) : (
              <ul className={cx("timeline")}>
                {data.actions.map((a) => (
                  <li key={a.id}>
                    <Disc icon="clock" size="small" tone="neutral" />
                    <span className={cx("timelineText")}>
                      <strong>{titleCase(a.action)}</strong>
                      <span>
                        {formatDateTime(a.createdAt)}
                        {a.reason ? ` · ${a.reason}` : ""}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className={cx("side")}>
          <MemberPanel userId={data.authorUserId} />
        </div>
      </div>
    </>
  );
}

"use client";

import { copy, fill } from "@fleettrust/copy";
import { errorMessage } from "@fleettrust/sdk";
import { formatDateTime, titleCase } from "@fleettrust/types";
import { type SubmitEvent, use, useState } from "react";

import { Button } from "@/components/button";
import { ConfirmAction } from "@/components/confirm-action";
import { TextArea } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { PageHeader } from "@/components/layout";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { CardHead, cx, Disc } from "../../admin-ui";

const t = copy.web.admin.supportCase;

const ACTION_LABELS: Record<string, string> = {
  get "support.case_opened"() {
    return t.caseOpened;
  },
  get "support.sessions_revoked"() {
    return t.sessionsRevoked;
  },
  get "support.sign_in_link_sent"() {
    return t.linkSent;
  },
  get "support.case_closed"() {
    return t.caseClosed;
  },
};

/** One support case: account actions are only possible while it's open. */
export default function SupportCasePage(props: PageProps<"/app/admin/support/[caseId]">) {
  const { caseId } = use(props.params);
  const { api } = useSession();
  const supportCase = useLoad(() => api.supportCase(caseId), `support-case-${caseId}`);
  const [resolution, setResolution] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (supportCase.status === "loading") return <Loading />;
  if (supportCase.status === "error")
    return <ErrorNotice error={supportCase.error} onRetry={supportCase.reload} />;
  const data = supportCase.data;
  const open = data.status === "open";
  const who = data.subjectEmail ?? data.userId;

  async function act(work: () => Promise<void>, done: string) {
    setBusy(true);
    setMessage(null);
    try {
      await work();
      setMessage({ ok: true, text: done });
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title={fill(t.title, { who })}
        crumbs={[{ href: "/app/admin/support", label: t.back }, { label: who }]}
        description={
          <span className="cluster">
            <Badge tone={open ? "caution" : "neutral"}>{titleCase(data.status)}</Badge>
            <span>
              {fill(t.opened, {
                time: formatDateTime(data.openedAt),
                by: data.openedBy ?? t.staff,
              })}
            </span>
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
          <section className={cx("card")} aria-labelledby="case-details">
            <CardHead id="case-details" icon="inbox" title={t.details} />
            <dl className={cx("facts")}>
              <dt>{t.account}</dt>
              <dd>{who}</dd>
              <dt>{t.reason}</dt>
              <dd>{data.reason}</dd>
              <dt>{t.status}</dt>
              <dd>
                <Badge tone={open ? "caution" : "neutral"}>{titleCase(data.status)}</Badge>
              </dd>
              <dt>{t.openedLabel}</dt>
              <dd>{formatDateTime(data.openedAt)}</dd>
              {data.closedAt ? (
                <>
                  <dt>{t.closedLabel}</dt>
                  <dd>{formatDateTime(data.closedAt)}</dd>
                </>
              ) : null}
              {data.resolution ? (
                <>
                  <dt>{t.resolution}</dt>
                  <dd>{data.resolution}</dd>
                </>
              ) : null}
            </dl>
          </section>

          <section className={cx("card")} aria-labelledby="case-history">
            <CardHead id="case-history" icon="clock" title={t.whatHappened} />
            <ol className={cx("timeline")}>
              {data.actions.map((a) => (
                <li key={`${a.action}-${a.at}`}>
                  <Disc icon="check" size="small" tone="neutral" />
                  <span className={cx("timelineText")}>
                    <strong>{ACTION_LABELS[a.action] ?? a.action}</strong>
                    <span>{formatDateTime(a.at)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className={cx("side")} aria-labelledby="case-actions">
          <h2 id="case-actions" className={cx("sideTitle")}>
            {t.help}
          </h2>
          {open ? (
            <>
              <p className={cx("sideIntro")}>{t.linkNote}</p>
              <div className={cx("actionCard")}>
                <Disc icon="message" size="small" />
                <div className={cx("actionCardText")}>
                  <h3>{t.emailLink}</h3>
                  <p>{t.emailLinkBody}</p>
                  <div>
                    <Button
                      variant="secondary"
                      busy={busy}
                      onClick={() =>
                        void act(async () => {
                          supportCase.setData(await api.supportSendSignInLink(caseId));
                        }, t.linkEmailed)
                      }
                    >
                      {t.emailLink}
                    </Button>
                  </div>
                </div>
              </div>
              <div className={cx("actionCard")}>
                <Disc icon="logout" size="small" />
                <div className={cx("actionCardText")}>
                  <h3>{t.signOutEverywhere}</h3>
                  <p>{t.signOutBody}</p>
                  <div>
                    <ConfirmAction
                      label={t.signOutEverywhere}
                      phrase="SIGN OUT"
                      consequence={t.signOutConsequence}
                      onConfirm={async () => {
                        supportCase.setData(
                          await api.supportRevokeSessions(caseId, "support.revoke_sessions"),
                        );
                        setMessage({ ok: true, text: t.signedOut });
                      }}
                    />
                  </div>
                </div>
              </div>
              <form
                className={cx("actionCard")}
                onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
                  event.preventDefault();
                  void act(async () => {
                    supportCase.setData(await api.closeSupportCase(caseId, resolution.trim()));
                  }, t.closedDone);
                }}
              >
                <Disc icon="check" size="small" tone="good" />
                <div className={cx("actionCardText")}>
                  <h3>{t.closeTitle}</h3>
                  <TextArea
                    label={t.resolution}
                    required
                    minLength={3}
                    maxLength={1000}
                    value={resolution}
                    onChange={(event) => {
                      setResolution(event.target.value);
                    }}
                  />
                  <div>
                    <Button type="submit" disabled={resolution.trim().length < 3} busy={busy}>
                      {t.close}
                    </Button>
                  </div>
                </div>
              </form>
            </>
          ) : (
            <Notice>
              <p>{fill(t.closed, { resolution: data.resolution ?? "" })}</p>
            </Notice>
          )}
        </aside>
      </div>
    </>
  );
}

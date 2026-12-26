"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import { errorMessage } from "@fleettrust/sdk";
import { formatDate, formatDateTime, type SupportAccountDto, titleCase } from "@fleettrust/types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/button";
import { TextArea, TextField } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { EmptyBox } from "@/components/ui";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { CardHead, cx, Disc, ExtraIcon } from "../admin-ui";

const t = copy.web.admin.support;

/**
 * Support (support agents): look up account metadata and open a case. Account actions
 * (sign out everywhere, send a sign-in link) happen inside a case, so the audit log shows why.
 * No documents, messages or request contents are shown here (SRS §2.3).
 */
export default function SupportPage() {
  const { api } = useSession();
  const router = useRouter();
  const cases = useLoad(() => api.supportCases("open"), "support-cases");
  const [email, setEmail] = useState("");
  const [account, setAccount] = useState<SupportAccountDto | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function lookup(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setAccount(null);
    try {
      setAccount(await api.supportLookup({ email: email.trim().toLowerCase() }));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  async function openCase(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!account) return;
    setError(null);
    try {
      const created = await api.openSupportCase({ userId: account.userId, reason: reason.trim() });
      router.push(`/app/admin/support/${created.id}`);
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }

  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      <div className={cx("split")}>
        <div className={cx("splitMain")}>
          <section className={cx("card")} aria-labelledby="support-find">
            <div className="stack" style={{ gap: 4 }}>
              <h2 id="support-find" className={cx("eyebrow")}>
                {t.find}
              </h2>
              <p className="muted" style={{ margin: 0 }}>
                {t.findHint}
              </p>
            </div>
            <form className={cx("searchRow")} onSubmit={(event) => void lookup(event)}>
              <TextField
                label={t.email}
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                }}
              />
              <Button type="submit" busy={busy}>
                <Icon name="search" size={18} />
                {t.lookUp}
              </Button>
            </form>
          </section>

          {error ? (
            <Notice tone="danger" live="assertive">
              <p>{error}</p>
            </Notice>
          ) : null}

          {account ? (
            <section className={cx("card")} aria-labelledby="support-account">
              <CardHead
                id="support-account"
                icon="user"
                title={account.displayName ?? account.email ?? t.account}
                end={
                  <Badge tone={account.status === "active" ? "verified" : "caution"}>
                    {titleCase(account.status)}
                  </Badge>
                }
              />
              <dl className={cx("facts")}>
                <dt>{t.emailLabel}</dt>
                <dd>
                  {fill(t.emailValue, {
                    email: account.email ?? t.none,
                    state: account.emailVerified ? t.verified : t.notVerified,
                  })}
                </dd>
                <dt>{t.status}</dt>
                <dd>
                  {titleCase(account.status)}
                  {account.activeSanctions > 0
                    ? ` · ${plural(account.activeSanctions, t.activeSuspensions)}`
                    : ""}
                </dd>
                <dt>{t.joined}</dt>
                <dd>{formatDate(account.createdAt)}</dd>
                <dt>{t.lastSeen}</dt>
                <dd>
                  {fill(t.lastSeenValue, {
                    time: formatDateTime(account.lastSeenAt),
                    provider: account.lastSignInProvider ?? t.unknown,
                  })}
                </dd>
                <dt>{t.organizations}</dt>
                <dd>
                  {account.organizations.length === 0
                    ? t.noOrganizations
                    : account.organizations
                        .map((o) => `${o.name} (${o.kind}, ${o.role})`)
                        .join("; ")}
                </dd>
                <dt>{t.openCases}</dt>
                <dd>{account.openCases}</dd>
              </dl>
              <form className="stack" onSubmit={(event) => void openCase(event)}>
                <TextArea
                  label={t.why}
                  hint={t.whyHint}
                  required
                  minLength={5}
                  maxLength={1000}
                  value={reason}
                  onChange={(event) => {
                    setReason(event.target.value);
                  }}
                />
                <div>
                  <Button type="submit" disabled={reason.trim().length < 5}>
                    {t.openCase}
                  </Button>
                </div>
              </form>
            </section>
          ) : null}

          <section className={cx("tableCard")} aria-labelledby="support-cases">
            <div className={cx("tableHead")}>
              <h2 id="support-cases">
                {t.openCases}
                {cases.status === "ready" ? (
                  <span className={cx("count")}>{cases.data.length}</span>
                ) : null}
              </h2>
            </div>
            {cases.status === "loading" ? (
              <div className={cx("tableEmpty")}>
                <Loading />
              </div>
            ) : null}
            {cases.status === "error" ? (
              <div className={cx("tableEmpty")}>
                <ErrorNotice error={cases.error} onRetry={cases.reload} />
              </div>
            ) : null}
            {cases.status === "ready" && cases.data.length === 0 ? (
              <div className={cx("tableEmpty")}>
                <EmptyBox icon="inbox">
                  <p>{t.noCases}</p>
                </EmptyBox>
              </div>
            ) : null}
            {cases.status === "ready" && cases.data.length > 0 ? (
              <div className="table-wrap" tabIndex={0} role="region" aria-label={t.openCases}>
                <table className="table">
                  <caption className="visually-hidden">{t.openCases}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t.caseColumn}</th>
                      <th scope="col">{t.accountColumn}</th>
                      <th scope="col">{t.reasonColumn}</th>
                      <th scope="col">{t.status}</th>
                      <th scope="col">{t.openedColumn}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cases.data.map((c) => (
                      <tr key={c.id}>
                        <td className={cx("nowrap")}>
                          <Link href={`/app/admin/support/${c.id}`}>
                            {fill(t.caseRef, { id: c.id.slice(0, 8) })}
                          </Link>
                        </td>
                        <td>
                          <span className={cx("cellMain")}>
                            <strong>{c.subjectEmail ?? c.userId}</strong>
                          </span>
                        </td>
                        <td>{c.reason.slice(0, 80)}</td>
                        <td>
                          <Badge tone="caution">{titleCase(c.status)}</Badge>
                        </td>
                        <td>
                          <span className={cx("cellMain")}>
                            <span className={cx("nowrap")}>{formatDateTime(c.openedAt)}</span>
                            <span className={cx("cellSub")}>
                              {fill(t.openedBy, { by: c.openedBy ?? t.staff })}
                            </span>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </section>
        </div>

        <aside className={cx("side")} aria-labelledby="support-steps">
          <h2 id="support-steps" className={cx("sideTitle")}>
            <ExtraIcon name="key" size={20} />
            {t.stepsTitle}
          </h2>
          <p className={cx("sideIntro")}>{t.stepsIntro}</p>
          <StepCard icon="search" title={t.stepLookUp} body={t.stepLookUpBody} />
          <StepCard icon="inbox" title={t.stepOpen} body={t.stepOpenBody} />
          <StepCard icon="message" title={t.stepLink} body={t.stepLinkBody} />
          <StepCard extra="phone" title={t.stepSignOut} body={t.stepSignOutBody} />
          <p className={cx("note")}>
            <ExtraIcon name="info" size={18} />
            {t.privacyNote}
          </p>
        </aside>
      </div>
    </>
  );
}

function StepCard({
  icon,
  extra,
  title,
  body,
}: {
  icon?: "search" | "inbox" | "message";
  extra?: "phone";
  title: string;
  body: string;
}) {
  return (
    <div className={cx("actionCard")}>
      <Disc icon={icon} extra={extra} size="small" />
      <div className={cx("actionCardText")}>
        <h3>{title}</h3>
        <p>{body}</p>
      </div>
    </div>
  );
}

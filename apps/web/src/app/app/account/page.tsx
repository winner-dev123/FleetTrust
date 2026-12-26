"use client";

import { copy, fill } from "@fleettrust/copy";
import { errorMessage } from "@fleettrust/sdk";
import { formatDate } from "@fleettrust/types";
import Link from "next/link";
import { type ReactNode, type SubmitEvent, useState } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon, type IconName } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { PrivacyPanel } from "@/components/privacy-panel";
import { UsagePanel } from "@/components/usage-panel";
import { useAccount } from "@/lib/account";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import styles from "./account.module.css";

const t = copy.web.app.account;

const cls = (name: string): string => styles[name] ?? "";

/** A settings card: a soft icon disc beside the title, an optional action on the right. */
function SettingsCard({
  id,
  icon,
  title,
  action,
  children,
}: {
  id: string;
  icon: IconName;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={cls("card")} id={id} aria-labelledby={`${id}-title`}>
      <span className={cls("disc")} aria-hidden="true">
        <Icon name={icon} size={24} />
      </span>
      <div className={cls("cardBody")}>
        <div className={cls("cardHead")}>
          <h2 id={`${id}-title`}>{title}</h2>
          {action}
        </div>
        {children}
      </div>
    </section>
  );
}

function PowerUserCard() {
  const { api } = useSession();
  const status = useLoad(() => api.myPowerUser(), "power-user");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status.status === "loading") return <Loading label={t.powerUserLoading} />;
  if (status.status === "error") return <ErrorNotice error={status.error} />;
  const data = status.data;
  const criteria = [
    [t.verifiedIdentity, data.eligibility.criteria.verifiedIdentity],
    [t.accountAge, data.eligibility.criteria.accountAge],
    [t.activity, data.eligibility.criteria.activity],
    [t.goodStanding, data.eligibility.criteria.standing],
  ] as const;

  async function claim() {
    setBusy(true);
    setMessage(null);
    try {
      status.setData(await api.claimPowerUser());
    } catch (failure) {
      setMessage(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsCard
      id="power-user"
      icon="shield"
      title={t.powerUser}
      action={
        data.status === "active" ? (
          <Badge tone="verified">{fill(t.powerUserSince, { date: formatDate(data.since) })}</Badge>
        ) : null
      }
    >
      <p className={cls("lede")}>
        {data.meaning}
        {data.status === "active" && !data.shown ? ` ${t.notShown}` : ""}
      </p>
      {data.status === "revoked" ? (
        <Notice tone="caution">
          <p>
            {data.revokeReason
              ? fill(t.removedOn, { date: formatDate(data.revokedAt), reason: data.revokeReason })
              : fill(t.removedOnNoReason, { date: formatDate(data.revokedAt) })}
          </p>
          {data.appeal ? null : <Link href="/app/appeals">{t.appealDecision}</Link>}
        </Notice>
      ) : null}
      <ul className={cls("criteria")}>
        {criteria.map(([label, criterion]) => (
          <li key={label} className={criterion.met ? cls("met") : undefined}>
            <span className={cls("criterionIcon")} aria-hidden="true">
              <Icon name={criterion.met ? "check" : "clock"} size={18} />
            </span>
            <span className={cls("criterionText")}>
              <strong>{label}</strong>
              <span>{criterion.detail}</span>
            </span>
            <Badge tone={criterion.met ? "verified" : "neutral"}>
              {criterion.met ? t.met : t.notYet}
            </Badge>
          </li>
        ))}
      </ul>
      {data.status !== "active" ? (
        <div className={cls("claim")}>
          <Button onClick={() => void claim()} disabled={!data.eligibility.eligible} busy={busy}>
            {t.claim}
          </Button>
          {!data.eligibility.eligible ? <p className={cls("hint")}>{t.claimHint}</p> : null}
        </div>
      ) : null}
      {message ? (
        <Notice tone="danger" live="assertive">
          <p>{message}</p>
        </Notice>
      ) : null}
    </SettingsCard>
  );
}

const SECTIONS: readonly { id: string; icon: IconName; label: () => string }[] = [
  { id: "profile", icon: "user", label: () => t.profile },
  { id: "usage", icon: "chart", label: () => t.planAndUsage },
  { id: "power-user", icon: "shield", label: () => t.powerUser },
  { id: "privacy", icon: "file", label: () => copy.web.privacy.title },
  { id: "moderation", icon: "flag", label: () => t.moderation },
  { id: "sessions", icon: "logout", label: () => t.sessions },
];

/** Account settings: profile, plan usage, Power User, privacy, moderation and sessions. */
export default function AccountPage() {
  const { api, signOut } = useSession();
  const { me, refresh } = useAccount();
  const [name, setName] = useState(me.displayName ?? "");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const usage = useLoad(() => api.myEntitlements(), "my-usage");

  async function saveName(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await api.updateMe({ displayName: name.trim() === "" ? null : name.trim() });
      await refresh();
      setMessage({ ok: true, text: t.saved });
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    }
  }

  async function signOutEverywhere() {
    try {
      await api.revokeAllSessions();
    } finally {
      await signOut();
    }
  }

  return (
    <>
      <PageHeader title={t.title} description={fill(t.signedInAs, { email: me.email ?? t.you })} />
      <div className={cls("layout")}>
        <aside className={cls("aside")}>
          <nav aria-label={t.sections}>
            <ul className={cls("sections")}>
              {SECTIONS.map((section) => (
                <li key={section.id}>
                  <a href={`#${section.id}`}>
                    <Icon name={section.icon} size={22} />
                    {section.label()}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <Link className={cls("help")} href="/how-it-works">
            <Icon name="shield" size={24} />
            <span>
              <strong>{copy.web.shell.helpTitle}</strong>
              <span>{copy.web.shell.helpLink}</span>
            </span>
          </Link>
        </aside>

        <div className={cls("main")}>
          <SettingsCard id="profile" icon="user" title={t.profile}>
            <form className={cls("profile")} onSubmit={(event) => void saveName(event)}>
              <TextField
                label={t.displayName}
                hint={t.displayNameHint}
                maxLength={50}
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                }}
              />
              <Button type="submit" variant="secondary">
                {t.save}
              </Button>
            </form>
            {message ? (
              <Notice tone={message.ok ? "success" : "danger"} live="polite">
                <p>{message.text}</p>
              </Notice>
            ) : null}
            <dl className={cls("facts")}>
              <div>
                <dt>{t.email}</dt>
                <dd>{me.email ?? "—"}</dd>
              </div>
              <div>
                <dt>{t.timeZone}</dt>
                <dd>{me.timeZone}</dd>
              </div>
              <div>
                <dt>{t.memberSince}</dt>
                <dd>{formatDate(me.createdAt)}</dd>
              </div>
            </dl>
          </SettingsCard>

          <SettingsCard id="usage" icon="chart" title={t.planAndUsage}>
            <div className={cls("usage")}>
              {usage.status === "loading" ? <Loading /> : null}
              {usage.status === "error" ? <ErrorNotice error={usage.error} /> : null}
              {usage.status === "ready" ? <UsagePanel usage={usage.data} /> : null}
            </div>
          </SettingsCard>

          <PowerUserCard />

          <div id="privacy" className={cls("anchor")}>
            <PrivacyPanel />
          </div>

          <div className={cls("pair")}>
            <SettingsCard id="moderation" icon="flag" title={t.moderation}>
              <p className={cls("lede")}>
                {t.moderationBefore} <Link href="/app/appeals">{t.moderationLink}</Link>.
              </p>
            </SettingsCard>

            <SettingsCard id="sessions" icon="logout" title={t.sessions}>
              <p className={cls("lede")}>{t.sessionsBody}</p>
              <div className={cls("buttons")}>
                <Button onClick={() => void signOut()}>
                  <Icon name="logout" size={18} />
                  {t.signOut}
                </Button>
                <Button variant="secondary" onClick={() => void signOutEverywhere()}>
                  {t.signOutEverywhere}
                </Button>
              </div>
            </SettingsCard>
          </div>
        </div>
      </div>
    </>
  );
}

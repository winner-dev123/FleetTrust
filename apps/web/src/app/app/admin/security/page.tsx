"use client";

import { copy, fill } from "@fleettrust/copy";
import { multiFactor, type TotpSecret, TotpMultiFactorGenerator } from "@firebase/auth";
import { useRouter } from "next/navigation";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/field";
import { Badge, Notice } from "@/components/feedback";
import { PageHeader } from "@/components/layout";
import { useAdmin } from "@/lib/admin-context";
import { firebaseAuth } from "@/lib/firebase";
import { rememberReturnPath } from "@/lib/return-path";
import { useSession } from "@/lib/session";

import { cx, Disc } from "../admin-ui";

const t = copy.web.admin.security;

type Step =
  | { kind: "idle" }
  | { kind: "secret"; secret: TotpSecret; uri: string }
  | { kind: "done" }
  | { kind: "error"; message: string };

const requiresRecentLogin = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  error.code === "auth/requires-recent-login";

/**
 * Two-step sign-in for staff (Prompt 26): an authenticator app (TOTP through Identity
 * Platform, OQ-12). Every staff route needs it on the current sign-in.
 */
export default function SecurityPage() {
  const me = useAdmin();
  const router = useRouter();
  const { signOut } = useSession();
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const user = typeof window === "undefined" ? null : firebaseAuth().currentUser;
  const enrolled = user
    ? multiFactor(user).enrolledFactors.filter(
        (f) => f.factorId === TotpMultiFactorGenerator.FACTOR_ID,
      )
    : [];

  async function signInAgain() {
    rememberReturnPath(window.sessionStorage, "/app/admin");
    await signOut();
    router.replace("/sign-in");
  }

  async function start() {
    if (!user) return;
    setBusy(true);
    try {
      const session = await multiFactor(user).getSession();
      const secret = await TotpMultiFactorGenerator.generateSecret(session);
      setStep({
        kind: "secret",
        secret,
        uri: secret.generateQrCodeUrl(user.email ?? "staff", "FleetTrust"),
      });
    } catch (error) {
      setStep({
        kind: "error",
        message: requiresRecentLogin(error) ? t.recentLogin : t.startFailed,
      });
    } finally {
      setBusy(false);
    }
  }

  async function finish(event: SubmitEvent<HTMLFormElement>, secret: TotpSecret) {
    event.preventDefault();
    if (!user || !/^\d{6}$/.test(code.trim())) {
      setStep({ kind: "error", message: t.codeInvalid });
      return;
    }
    setBusy(true);
    try {
      await multiFactor(user).enroll(
        TotpMultiFactorGenerator.assertionForEnrollment(secret, code.trim()),
        t.appName,
      );
      setStep({ kind: "done" });
    } catch {
      setStep({
        kind: "error",
        message: t.codeRejected,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title={t.title} description={t.description} />

      <section className={cx("settingsCard")} aria-labelledby="mfa-status">
        <Disc
          extra="lock"
          size="large"
          tone={me.mfa.satisfied ? "good" : enrolled.length > 0 ? "caution" : "primary"}
        />
        <div className={cx("settingsBody")}>
          <div className={cx("settingTop")}>
            <div className={cx("settingText")}>
              <h2 id="mfa-status">
                {me.mfa.satisfied
                  ? t.satisfiedTitle
                  : enrolled.length > 0
                    ? t.againTitle
                    : t.notSetUpTitle}
              </h2>
              <p>
                {me.mfa.satisfied
                  ? t.satisfiedBody
                  : enrolled.length > 0
                    ? t.againBody
                    : t.notSetUpBody}
              </p>
            </div>
            <Badge tone={me.mfa.satisfied ? "verified" : "caution"}>
              {me.mfa.satisfied ? t.badgeOn : enrolled.length > 0 ? t.badgeAgain : t.badgeOff}
            </Badge>
          </div>
          {!me.mfa.satisfied && enrolled.length > 0 ? (
            <div>
              <Button onClick={() => void signInAgain()}>{t.signInAgain}</Button>
            </div>
          ) : null}
        </div>
      </section>

      {enrolled.length === 0 ? (
        <section className={cx("settingsCard")} aria-labelledby="mfa-setup">
          <Disc extra="phone" size="large" />
          <div className={cx("settingsBody")}>
            <h2 id="mfa-setup">{t.setUpTitle}</h2>
            {step.kind === "idle" ? (
              <>
                <p>{t.setUpBody}</p>
                <div>
                  <Button busy={busy} onClick={() => void start()}>
                    {t.start}
                  </Button>
                </div>
              </>
            ) : null}
            {step.kind === "secret" ? (
              <form className="stack" onSubmit={(event) => void finish(event, step.secret)}>
                <ol className={cx("steps")}>
                  <li>
                    <span>
                      {t.stepKey} <code>{step.secret.secretKey}</code>
                    </span>
                  </li>
                  <li>
                    <span>
                      {t.stepLinkBefore} <a href={step.uri}>{t.stepLink}</a> {t.stepLinkAfter}
                    </span>
                  </li>
                  <li>
                    <span>{t.stepCode}</span>
                  </li>
                </ol>
                <div className={cx("searchRow")}>
                  <TextField
                    label={t.code}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(event) => {
                      setCode(event.target.value);
                    }}
                  />
                  <Button type="submit" busy={busy}>
                    {t.turnOn}
                  </Button>
                </div>
              </form>
            ) : null}
            {step.kind === "done" ? (
              <Notice tone="success" live="polite" title={t.onTitle}>
                <p>{t.onBody}</p>
                <Button onClick={() => void signInAgain()}>{t.signInAgain}</Button>
              </Notice>
            ) : null}
            {step.kind === "error" ? (
              <Notice tone="danger" live="assertive">
                <p>{step.message}</p>
                <div className="cluster">
                  <Button variant="secondary" onClick={() => void signInAgain()}>
                    {t.signInAgain}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setStep({ kind: "idle" });
                    }}
                  >
                    {t.tryAgain}
                  </Button>
                </div>
              </Notice>
            ) : null}
          </div>
        </section>
      ) : (
        <section className={cx("settingsCard")} aria-labelledby="mfa-app">
          <Disc extra="phone" size="large" tone="good" />
          <div className={cx("settingsBody")}>
            <h2 id="mfa-app">{t.yourApp}</h2>
            <p>
              {fill(t.enrolled, {
                apps: enrolled.map((f) => f.displayName ?? t.appName).join(", "),
              })}
            </p>
          </div>
        </section>
      )}
    </>
  );
}

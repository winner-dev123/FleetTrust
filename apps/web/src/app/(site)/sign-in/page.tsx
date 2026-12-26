"use client";

import { copy } from "@fleettrust/copy";
import {
  type AuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  sendSignInLinkToEmail,
  signInWithPopup,
} from "@firebase/auth";
import { useRouter } from "next/navigation";
import { type SubmitEvent, useState } from "react";

import { AppleLogo, GoogleLogo } from "@/components/brand-logos";
import { Button } from "@/components/button";
import { TextField } from "@/components/field";
import { Notice } from "@/components/feedback";
import { webEnv } from "@/env";
import { MfaChallenge } from "@/components/mfa-challenge";
import { isMfaRequiredError } from "@/lib/admin";
import { apiClient, firebaseAuth } from "@/lib/firebase";
import { afterSignInPath } from "@/lib/pending-invitation";
import { emailLinkSettings, normaliseEmail, rememberPendingEmail } from "@/lib/email-link";
import { type PendingMfa, pendingMfa } from "@/lib/mfa";

import { AuthCard } from "../auth-card";
import stylesModule from "../auth-card.module.css";
import { SiteIcon } from "../site-icons";
import { moduleClasses } from "../module-classes";

const styles = moduleClasses(stylesModule);

type Status =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent"; email: string }
  | { kind: "error"; message: string }
  | { kind: "socialError"; message: string }
  | { kind: "mfa"; pending: PendingMfa };

/**
 * Minimal signup and sign-in (SRS FR-01): an email address or a Google/Apple account. No
 * password, no documents. The account is created on the first API call after sign-in. Laid out
 * after the sign-in mockup: one centred card on a soft, blurred photo. Google and Apple open in
 * a Firebase popup; Apple is shown only once it is configured (`NEXT_PUBLIC_SIGN_IN_APPLE`).
 */
export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  async function sendLink(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = normaliseEmail(email);
    if (!address) {
      setStatus({ kind: "error", message: copy.web.signIn.emailInvalid });
      return;
    }
    setStatus({ kind: "sending" });
    try {
      await sendSignInLinkToEmail(
        firebaseAuth(),
        address,
        emailLinkSettings(window.location.origin),
      );
      rememberPendingEmail(window.localStorage, address);
      setStatus({ kind: "sent", email: address });
    } catch {
      setStatus({
        kind: "error",
        message: copy.web.signIn.sendFailed,
      });
    }
  }

  async function finish() {
    await apiClient().me();
    router.replace(afterSignInPath());
  }

  async function signInWith(provider: AuthProvider) {
    setStatus({ kind: "idle" });
    try {
      await signInWithPopup(firebaseAuth(), provider);
      await finish();
    } catch (error) {
      // Staff accounts with two-step sign-in need a code from their authenticator app.
      if (isMfaRequiredError(error)) {
        setStatus({ kind: "mfa", pending: pendingMfa(error) });
        return;
      }
      setStatus({ kind: "socialError", message: popupErrorMessage(error) });
    }
  }

  if (status.kind === "mfa") {
    return (
      <AuthCard>
        <title>{copy.web.signIn.mfaPageTitle}</title>
        <h1 className={styles("title")}>{copy.web.signIn.title}</h1>
        <div className={styles("left")}>
          <MfaChallenge
            available={status.pending.available}
            resolve={async (code) => {
              await status.pending.resolve(code);
              await finish();
            }}
          />
        </div>
      </AuthCard>
    );
  }

  const apple = new OAuthProvider("apple.com");
  apple.addScope("email");

  return (
    <AuthCard>
      <title>{copy.web.signIn.pageTitle}</title>
      <h1 className={styles("title")}>{copy.web.signIn.welcomeTitle}</h1>
      <p className={styles("lede")}>{copy.web.signIn.intro}</p>

      {status.kind === "sent" ? (
        <div className={styles("left")}>
          <Notice tone="success" live="polite" title={copy.web.signIn.sentTitle}>
            <p>
              {copy.web.signIn.sentBefore} <strong>{status.email}</strong>.{" "}
              {copy.web.signIn.sentAfter}
            </p>
          </Notice>
        </div>
      ) : (
        <form className={styles("form")} onSubmit={(event) => void sendLink(event)} noValidate>
          <TextField
            label={copy.web.signIn.emailLabel}
            type="email"
            autoComplete="email"
            required
            value={email}
            error={status.kind === "error" ? status.message : null}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
          <Button type="submit" block large busy={status.kind === "sending"}>
            <SiteIcon name="mail" size={22} />
            {status.kind === "sending" ? copy.web.signIn.sending : copy.web.signIn.sendLink}
          </Button>
        </form>
      )}

      <p className={styles("divider")}>{copy.web.signIn.or}</p>
      <div className={styles("socials")}>
        <Button
          variant="secondary"
          block
          className="btn--social"
          onClick={() => void signInWith(new GoogleAuthProvider())}
        >
          <GoogleLogo size={22} />
          {copy.web.signIn.google}
        </Button>
        {webEnv.signIn.apple ? (
          <Button
            variant="secondary"
            block
            className="btn--social"
            onClick={() => void signInWith(apple)}
          >
            <AppleLogo size={22} />
            {copy.web.signIn.apple}
          </Button>
        ) : null}
      </div>
      {status.kind === "socialError" ? (
        <div className={styles("left")}>
          <Notice tone="danger" live="assertive">
            <p>{status.message}</p>
          </Notice>
        </div>
      ) : null}
      <p className={styles("note")}>{copy.web.signIn.responsible}</p>
    </AuthCard>
  );
}

/** A clear message for the usual popup problems; anything else gets the general one. */
function popupErrorMessage(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  if (code === "auth/popup-blocked") return copy.web.signIn.popupBlocked;
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
    return copy.web.signIn.popupClosed;
  }
  return copy.web.signIn.popupFailed;
}

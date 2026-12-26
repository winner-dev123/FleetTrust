"use client";

import { copy, fill } from "@fleettrust/copy";
import { ApiError } from "@fleettrust/sdk";
import type { MyOrganization } from "@fleettrust/types";
import { onAuthStateChanged } from "@firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { ButtonLink } from "@/components/button";
import { Loading, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { apiClient, firebaseAuth } from "@/lib/firebase";
import {
  clearPendingInvitation,
  pendingInvitation,
  savePendingInvitation,
  tokenFromHash,
} from "@/lib/pending-invitation";

import { AuthCard } from "../../auth-card";
import stylesModule from "../../auth-card.module.css";
import { moduleClasses } from "../../module-classes";

const styles = moduleClasses(stylesModule);

type State =
  | { kind: "working" }
  | { kind: "joined"; membership: MyOrganization }
  | { kind: "failed"; message: string };

const MESSAGES: Record<string, string> = {
  get invitation_expired() {
    return copy.web.invitation.expired;
  },
  get invitation_revoked() {
    return copy.web.invitation.revoked;
  },
  get invitation_used() {
    return copy.web.invitation.used;
  },
  get invitation_not_found() {
    return copy.web.invitation.notFound;
  },
  get invitation_email_mismatch() {
    return copy.web.invitation.emailMismatch;
  },
  get email_not_verified() {
    return copy.web.invitation.emailNotVerified;
  },
  get already_member() {
    return copy.web.invitation.alreadyMember;
  },
  get organization_suspended() {
    return copy.web.invitation.organizationSuspended;
  },
};

/** Opened from an invitation link: `/invitations/accept#token=…`. */
export default function AcceptInvitationPage() {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "working" });

  useEffect(() => {
    const fromLink = tokenFromHash(window.location.hash);
    if (fromLink) {
      savePendingInvitation(fromLink);
      // Drop the token from the address bar and history.
      window.history.replaceState(null, "", "/invitations/accept");
    }

    return onAuthStateChanged(firebaseAuth(), (user) => {
      const token = pendingInvitation();
      if (!token) {
        setState({ kind: "failed", message: copy.web.invitation.incomplete });
        return;
      }
      if (!user) {
        router.replace("/sign-in");
        return;
      }
      apiClient()
        .acceptInvitation(token)
        .then((membership) => {
          clearPendingInvitation();
          setState({ kind: "joined", membership });
        })
        .catch((error: unknown) => {
          const reason = error instanceof ApiError ? error.reason : undefined;
          // Wrong account: keep the token so signing in with the right one can still use it.
          if (reason !== "invitation_email_mismatch" && reason !== "email_not_verified") {
            clearPendingInvitation();
          }
          setState({
            kind: "failed",
            message: (reason && MESSAGES[reason]) ?? copy.web.invitation.failed,
          });
        });
    });
  }, [router]);

  return (
    <AuthCard wide>
      <title>{copy.web.invitation.pageTitle}</title>
      <h1 className={styles("title")}>{copy.web.invitation.title}</h1>
      <p className={styles("lede")}>{copy.web.invitation.intro}</p>
      {state.kind === "working" && <Loading label={copy.web.invitation.checking} />}
      {state.kind === "joined" && (
        <>
          <div className={styles("role")}>
            <span className={styles("roleIcon")} aria-hidden="true">
              <Icon name="users" size={30} />
            </span>
            <p role="status">
              {copy.web.invitation.joinedBefore}{" "}
              <strong>{state.membership.organization.name}</strong>{" "}
              {fill(copy.web.invitation.joinedAs, { role: state.membership.role })}
            </p>
          </div>
          <ButtonLink large href={`/app/o/${state.membership.organization.id}`}>
            {fill(copy.web.invitation.open, { name: state.membership.organization.name })}{" "}
            <Icon name="arrow" size={18} />
          </ButtonLink>
        </>
      )}
      {state.kind === "failed" && (
        <div className={styles("left")}>
          <Notice tone="danger" live="assertive">
            <p>{state.message}</p>
          </Notice>
        </div>
      )}
    </AuthCard>
  );
}

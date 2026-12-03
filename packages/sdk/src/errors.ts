import { fillTemplate, localized } from "@fleettrust/types";

import { ApiError, type ApiErrorReason } from "./client.js";

/** Plain-language messages for the error reasons people meet most often. */
const REASON_MESSAGES: Partial<Record<ApiErrorReason, string>> = localized(
  ["copy", "errors", "reasons"],
  {
    quota_exceeded:
      "You've reached your plan's limit for this. It resets as shown on your usage page, or FleetTrust staff can change your plan.",
    account_suspended:
      "Your account is suspended. You can still see the reason and appeal from your account page.",
    profile_incomplete: "Add a display name on your account page first.",
    insufficient_permission: "Your role in this organization doesn't allow this.",
    organization_suspended: "This organization is suspended.",
    expired_token: "Your session has ended. Please sign in again.",
    revoked_token: "Your session has ended. Please sign in again.",
    invalid_token: "Your session has ended. Please sign in again.",
    missing_token: "Please sign in to continue.",
    reauthentication_required: "For your security, please sign in again.",
    sole_owner:
      "You're the only owner of an organization. Make someone else an owner, or close it, first.",
    signups_paused: "New accounts are paused for a short while. Please try again later.",
    pilot_invite_only:
      "FleetTrust is in a limited pilot, and this email address isn't on the pilot list yet. Ask the person who invited you, or sign in with the email address they invited.",
  },
);

/** Messages by situation (translated through the copy catalog). */
const MESSAGES = localized(["copy", "errors", "general"], {
  unknown: "Something went wrong. Please try again.",
  network: "We couldn't reach FleetTrust. Check your connection and try again.",
  invalid: "Some details aren't valid. Check the form and try again.",
  signIn: "Please sign in to continue.",
  forbidden: "You don't have access to this.",
  notFound: "We couldn't find that. It may have been removed, or you may not have access.",
  conflict: "That can't be done right now.",
  conflictReason: "That can't be done right now ({reason}).",
  tooMany: "Too many attempts. Please wait a moment.",
  tooManyWait: "Too many attempts. Please try again in {seconds} seconds.",
  server: "Something went wrong on our side. Please try again.",
});

/** One sentence explaining an API failure, safe to show to anyone (never raw server text). */
export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return MESSAGES.unknown;
  if (error.reason !== undefined) {
    const known = REASON_MESSAGES[error.reason];
    if (known !== undefined) return known;
  }
  if (error.code === "network_error") {
    return MESSAGES.network;
  }
  switch (error.status) {
    case 400:
      return MESSAGES.invalid;
    case 401:
      return MESSAGES.signIn;
    case 403:
      return MESSAGES.forbidden;
    case 404:
      return MESSAGES.notFound;
    case 409:
      return error.reason === undefined
        ? MESSAGES.conflict
        : fillTemplate(MESSAGES.conflictReason, { reason: error.reason.replaceAll("_", " ") });
    case 429: {
      const wait = error.retryAfterSeconds;
      return wait === undefined
        ? MESSAGES.tooMany
        : fillTemplate(MESSAGES.tooManyWait, { seconds: wait });
    }
    default:
      return MESSAGES.server;
  }
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

/** True when the request never reached FleetTrust (offline, DNS, timeout), so a retry may work. */
export function isOffline(error: unknown): boolean {
  return error instanceof ApiError && error.code === "network_error";
}

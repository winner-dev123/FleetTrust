"use client";

import { copy, plural } from "@fleettrust/copy";
import { ApiError } from "@fleettrust/sdk";
import type { StaffRole } from "@fleettrust/types";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, ViewTransition } from "react";

import { useAccountState } from "@/lib/account";
import { badgeText, type InboxCounts, useInboxCounts } from "@/lib/inbox-counts";
import { appNavigation } from "@/lib/nav";
import { rememberReturnPath } from "@/lib/return-path";
import { takeExitPath } from "@/lib/session-exit";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { ErrorNotice, Loading, Notice } from "./feedback";
import { ConsentGate } from "./consent-gate";
import { SiteNotice } from "./site-notice";
import { NavMenu } from "./nav-menu";
import { Brand } from "./site-chrome";
import { DisplaySettings } from "./display-settings";
import { Icon, type IconName } from "./icon";

/** Pages a suspended member can still use (the API marks them @AllowSuspended). */
const SUSPENDED_ALLOWED = "/app/appeals";

/** Initials for the account avatar: from the first two words of the name, or the email's start. */
function initials(label: string): string {
  const words = label
    .replace(/@.*/, "")
    .split(/[\s._-]+/)
    .filter(Boolean);
  const first = words[0] ?? "?";
  const second = words[1];
  return (second ? first.charAt(0) + second.charAt(0) : first.slice(0, 2)).toUpperCase();
}

/** Bottom of the sidebar: who is signed in (opens account settings) and the sign-out button. */
function AccountCard() {
  const { signOut } = useSession();
  const account = useAccountState();
  const me = account.status === "ready" ? account.me : null;
  const name = me?.displayName ?? me?.email ?? copy.web.nav.account;
  const detail = me?.displayName && me.email ? me.email : copy.web.nav.account;
  return (
    <div className="account-card">
      <Link className="account-card__who" href="/app/account">
        <span className="account-card__avatar" aria-hidden="true">
          {initials(name)}
        </span>
        <span className="account-card__text">
          <span className="account-card__name">{name}</span>
          <span className="account-card__detail">{detail}</span>
        </span>
      </Link>
      <button
        type="button"
        className="account-card__sign-out"
        aria-label={copy.web.shell.signOut}
        title={copy.web.shell.signOut}
        onClick={() => void signOut()}
      >
        <Icon name="logout" size={18} />
      </button>
    </div>
  );
}

/** Above the account card: where to learn how FleetTrust works. */
function HelpCard() {
  return (
    <Link className="help-card" href="/how-it-works">
      <span className="help-card__icon" aria-hidden="true">
        <Icon name="shield" size={20} />
      </span>
      <span className="help-card__text">
        <strong>{copy.web.shell.helpTitle}</strong>
        <span>{copy.web.shell.helpLink}</span>
      </span>
      <Icon name="arrow" size={16} />
    </Link>
  );
}

/** One top bar icon with its unread number in the top-right corner (read out after the name). */
function TopBarLink({
  href,
  icon,
  label,
  count,
  unread,
}: {
  href: string;
  icon: IconName;
  label: string;
  count: number;
  unread: { one: string; other: string };
}) {
  const badge = badgeText(count);
  return (
    <Link className="app-topbar__icon" href={href}>
      <Icon name={icon} size={21} />
      <span className="visually-hidden">{label}</span>
      {badge ? (
        <>
          <span className="count-badge" aria-hidden="true">
            {badge}
          </span>{" "}
          <span className="visually-hidden">{plural(count, unread)}</span>
        </>
      ) : null}
    </Link>
  );
}

/** Top right of every signed-in page, level with the page title: messages and notifications. */
function AppTopBar({ counts }: { counts: InboxCounts }) {
  return (
    <div className="app-topbar">
      <TopBarLink
        href="/app/messages"
        icon="message"
        label={copy.web.nav.messages}
        count={counts.messages}
        unread={copy.web.shell.unreadMessages}
      />
      <TopBarLink
        href="/app/notifications"
        icon="bell"
        label={copy.web.nav.notifications}
        count={counts.notifications}
        unread={copy.web.shell.unreadNotifications}
      />
    </div>
  );
}

/** Staff roles for the sidebar's console links; null until known (or for non-staff). */
function useAdminRoles(isStaff: boolean): readonly StaffRole[] | null {
  const { api, user } = useSession();
  const me = useLoad(
    () => (isStaff ? api.adminMe() : Promise.resolve(null)),
    `shell-admin-${user?.uid ?? ""}-${String(isStaff)}`,
  );
  return me.status === "ready" && me.data ? me.data.roles : null;
}

/**
 * Signed-in shell: sends visitors to sign in (remembering where they were going), loads the
 * account, and shows navigation for the person's memberships.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const session = useSession();
  const account = useAccountState();
  const pathname = usePathname();
  const router = useRouter();
  const adminRoles = useAdminRoles(account.status === "ready" && account.isStaff);
  const counts = useInboxCounts();

  useEffect(() => {
    if (session.status !== "signed-out") return;
    const exit = takeExitPath();
    if (exit) {
      router.replace(exit);
      return;
    }
    rememberReturnPath(window.localStorage, window.location.pathname + window.location.search);
    router.replace("/sign-in");
  }, [session.status, router]);

  let body: ReactNode;
  let nav: ReactNode =
    session.status === "signed-in" && account.status === "error" ? (
      <div className="app-nav__foot">
        <AccountCard />
      </div>
    ) : null;
  if (session.status !== "signed-in" || account.status === "loading") {
    body = <Loading label={copy.web.shell.loadingAccount} />;
  } else if (account.status === "error") {
    const suspended =
      account.error instanceof ApiError && account.error.reason === "account_suspended";
    body =
      suspended && pathname.startsWith(SUSPENDED_ALLOWED) ? (
        children
      ) : suspended ? (
        <Notice tone="danger" title={copy.web.shell.suspendedTitle} live="assertive">
          <p>{copy.web.shell.suspendedBody}</p>
          <p>
            <Link href={SUSPENDED_ALLOWED}>{copy.web.shell.suspendedLink}</Link>
          </p>
        </Notice>
      ) : (
        <ErrorNotice error={account.error} />
      );
  } else {
    body = <ConsentGate>{children}</ConsentGate>;
    nav = (
      <NavMenu
        label={copy.web.shell.yourAreas}
        badges={{
          "/app/messages": { count: counts.messages, unread: copy.web.shell.unreadMessages },
          "/app/notifications": {
            count: counts.notifications,
            unread: copy.web.shell.unreadNotifications,
          },
        }}
        sections={appNavigation(account.organizations, {
          isStaff: account.isStaff,
          adminRoles,
        })}
        footer={
          <>
            <HelpCard />
            <AccountCard />
          </>
        }
      />
    );
  }

  // Wide screens: a full-height sidebar (logo, sections, account card) beside the page. Phones and
  // tablets: the same sidebar is a top bar with the logo and a Menu button.
  return (
    <>
      <div className="app-layout">
        <aside className="app-nav">
          <div className="app-nav__brand">
            <Brand href="/app" />
            <p className="app-nav__tagline" aria-hidden="true">
              {copy.web.shell.tagline}
            </p>
          </div>
          {nav}
        </aside>
        <div className="app-main">
          <AppTopBar counts={counts} />
          <SiteNotice />
          <main id="main" tabIndex={-1} className="container stack stack--lg">
            <ViewTransition>{body}</ViewTransition>
          </main>
        </div>
      </div>
      <DisplaySettings />
    </>
  );
}

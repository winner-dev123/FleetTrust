"use client";

import { copy } from "@fleettrust/copy";
import { ApiError } from "@fleettrust/sdk";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, ViewTransition } from "react";

import { useAccountState } from "@/lib/account";
import { appNavigation } from "@/lib/nav";
import { rememberReturnPath } from "@/lib/return-path";
import { takeExitPath } from "@/lib/session-exit";
import { useSession } from "@/lib/session";

import { ErrorNotice, Loading, Notice } from "./feedback";
import { ConsentGate } from "./consent-gate";
import { SiteNotice } from "./site-notice";
import { NavMenu } from "./nav-menu";
import { Brand } from "./site-chrome";
import { DisplaySettings } from "./display-settings";
import { Icon } from "./icon";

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
  const name =
    account.status === "ready"
      ? (account.me.displayName ?? account.me.email ?? copy.web.nav.account)
      : copy.web.nav.account;
  return (
    <div className="account-card">
      <Link className="account-card__who" href="/app/account">
        <span className="account-card__avatar" aria-hidden="true">
          {initials(name)}
        </span>
        <span className="account-card__name">{name}</span>
      </Link>
      <button type="button" className="account-card__sign-out" onClick={() => void signOut()}>
        <Icon name="logout" size={18} />
        {copy.web.shell.signOut}
      </button>
    </div>
  );
}

/** Above the page content: quick links that every signed-in page shares. */
function AppTopBar() {
  return (
    <div className="app-topbar">
      <Link className="pill-link" href="/search">
        <Icon name="search" size={18} /> {copy.web.shell.findServices}
      </Link>
      <Link
        className="app-topbar__icon"
        href="/app/notifications"
        aria-label={copy.web.nav.notifications}
      >
        <Icon name="bell" size={20} />
      </Link>
    </div>
  );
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
        sections={appNavigation(account.organizations, { isStaff: account.isStaff })}
        footer={<AccountCard />}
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
          </div>
          {nav}
        </aside>
        <div className="app-main">
          <AppTopBar />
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

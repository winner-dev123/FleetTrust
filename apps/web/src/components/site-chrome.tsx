"use client";

import { copy, fill } from "@fleettrust/copy";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { PUBLIC_NAV } from "@/lib/nav";
import { useSession } from "@/lib/session";

import logo from "../../public/images/brand/fleettrust-logo.png";

import { Icon, type IconName } from "./icon";
import { NavMenu } from "./nav-menu";
import { DisplaySettings } from "./display-settings";
import { LanguageMenu } from "./language-picker";
import styles from "./site-chrome.module.css";

const cls = (name: string): string => styles[name] ?? "";

export function SkipLink() {
  return (
    <a className="skip-link" href="#main">
      {copy.web.site.skipToContent}
    </a>
  );
}

/** The FleetTrust logo: the verified-car swoosh tile and the two-tone wordmark. */
export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand" href={href} aria-label={copy.web.site.homeLink}>
      <Image className="brand__logo" src={logo} alt="" width={42} height={42} priority />
      <span aria-hidden="true">
        {copy.web.site.brandFirst}
        <span className="brand__accent">{copy.web.site.brandSecond}</span>
      </span>
    </Link>
  );
}

function AccountLink() {
  const { status } = useSession();
  if (status === "loading") return null;
  return status === "signed-in" ? (
    <Link className="pill-link" href="/app">
      <Icon name="user" size={18} /> {copy.web.site.yourDashboard}
    </Link>
  ) : (
    <Link className="pill-link pill-link--primary" href="/sign-in">
      <Icon name="user" size={18} /> {copy.web.site.signIn}
    </Link>
  );
}

/**
 * Header for public pages, after the home mockup: the logo, the main links and the sign-in
 * button, across the wide page column. Emergency help stays visible on every screen size.
 */
export function SiteHeader() {
  return (
    <>
      <header className={`site-header ${cls("header")}`}>
        <div className={`site-header__inner ${cls("inner")}`}>
          <Brand />
          <div className="site-header__nav">
            <NavMenu
              label={copy.web.site.mainNav}
              items={PUBLIC_NAV.filter((item) => !item.emergency && !item.footerOnly)}
            />
          </div>
          <div className="site-header__account">
            <Link className="site-header__emergency" href="/emergency">
              {copy.web.site.emergencyHelp}
            </Link>
            <AccountLink />
          </div>
        </div>
      </header>
      <DisplaySettings />
    </>
  );
}

export function SiteFooter() {
  const onEmergencyPage = usePathname() === "/emergency";
  const points: [IconName, string][] = [
    ["shield", copy.web.site.footerPointEvidence],
    ["check", copy.web.site.footerPointPrices],
    ["bell", copy.web.site.footerPointAlerts],
  ];
  return (
    <footer className={`site-footer ${cls("footer")}`}>
      {/* The emergency card leads to /emergency, so it is left out on that page. */}
      {onEmergencyPage ? null : (
        <div className="site-footer__help">
          <span className="site-footer__help-icon" aria-hidden="true">
            <Icon name="alert" size={22} />
          </span>
          <div>
            <p className="site-footer__help-title">{copy.web.site.footerHelpTitle}</p>
            <p className="site-footer__help-body">{copy.web.site.footerHelpBody}</p>
          </div>
          <Link className="btn btn--danger" href="/emergency">
            {copy.web.site.emergencyHelp}
          </Link>
        </div>
      )}
      <div className="site-footer__grid">
        <div className="site-footer__brand">
          <Brand />
          <p className="site-footer__tagline">{copy.web.site.tagline}</p>
          <ul className="site-footer__points">
            {points.map(([icon, text]) => (
              <li key={text}>
                <span aria-hidden="true">
                  <Icon name={icon} size={15} />
                </span>
                {text}
              </li>
            ))}
          </ul>
          <LanguageMenu />
        </div>
        <nav aria-label={copy.web.site.footerExplore}>
          <strong>{copy.web.site.footerExplore}</strong>
          {PUBLIC_NAV.filter((item) => !item.emergency).map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>
        <nav aria-label={copy.web.site.footerSupport}>
          <strong>{copy.web.site.footerSupport}</strong>
          <Link href="/emergency">{copy.web.site.emergencyHelp}</Link>
          <Link href="/accessibility">{copy.web.site.accessibility}</Link>
        </nav>
        <nav aria-label={copy.web.site.footerLinks}>
          <strong>{copy.web.site.footerLegal}</strong>
          <Link href="/legal/privacy">{copy.web.site.privacyNotice}</Link>
          <Link href="/legal/terms">{copy.web.site.terms}</Link>
        </nav>
      </div>
      <div className="site-footer__legal">
        <p>{copy.web.site.footerAbout}</p>
        <p>{copy.web.site.footerTrust}</p>
      </div>
      <div className="site-footer__bottom">
        <p>{fill(copy.web.site.footerCopyright, { year: new Date().getFullYear() })}</p>
        <a className="site-footer__top-link" href="#main">
          {copy.web.site.backToTop}
          <span aria-hidden="true">
            <Icon name="arrow" size={16} />
          </span>
        </a>
      </div>
    </footer>
  );
}

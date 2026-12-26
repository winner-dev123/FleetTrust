import { copy, fill } from "@fleettrust/copy";
import { ApiError } from "@fleettrust/sdk";
import {
  CATEGORY_LABELS,
  openingStatusLabel,
  type PublicProviderProfile,
  VEHICLE_TYPE_LABELS,
  verificationLabel,
  localizeFixed,
} from "@fleettrust/types";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { cache } from "react";

import { ButtonLink } from "@/components/button";
import { Icon } from "@/components/icon";
import { CATEGORY_ICONS } from "@/lib/category-icons";
import { formatDate } from "@fleettrust/types";
import { publicApi } from "@/lib/public-api";
import { serverLocale } from "@/lib/locale-server";

import uiModule from "../../public.module.css";
import { SiteIcon } from "../../site-icons";
import { ContactDetails } from "./contact-details";
import stylesModule from "./provider.module.css";
import { moduleClasses } from "../../module-classes";

const ui = moduleClasses(uiModule);
const styles = moduleClasses(stylesModule);

export const dynamic = "force-dynamic";
// Room for an API cold start (25 s client timeout, ADR-0037).
export const maxDuration = 60;

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const DAY_NAMES: Record<(typeof DAYS)[number], string> = copy.web.provider.days;

const loadProfile = cache(async (slug: string): Promise<PublicProviderProfile> => {
  try {
    return await publicApi().provider(slug);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
});

export async function generateMetadata(props: PageProps<"/providers/[slug]">): Promise<Metadata> {
  await serverLocale();
  const { slug } = await props.params;
  const profile = await loadProfile(slug);
  return {
    title: profile.tradingName,
    description:
      profile.description?.slice(0, 160) ??
      fill(copy.web.provider.descriptionFallback, {
        categories: profile.categories.map((c) => CATEGORY_LABELS[c]).join(", "),
      }),
  };
}

/**
 * Public provider profile, after the provider mockup: a header with the evidence FleetTrust
 * checked, a request-a-quote card on the right, then three panels side by side (services and
 * indicative prices, branches, photos) and a trust strip. No star ratings: only what was checked
 * and what the provider published.
 */
export default async function ProviderPage(props: PageProps<"/providers/[slug]">) {
  await serverLocale();
  const { slug } = await props.params;
  const profile = await loadProfile(slug);
  const t = copy.web.provider;
  const logo = profile.media.find((m) => m.kind === "logo");
  const gallery = profile.media.filter((m) => m.kind === "gallery");
  const firstCategory = profile.categories[0];
  const statusBranch = profile.branches.find((b) => b.hours.status.known);
  const verifiedCount = profile.verification.filter((b) => b.status === "verified").length;
  const serviceArea = [...new Set(profile.branches.map((b) => b.locality).filter(Boolean))].join(
    ", ",
  );
  const requestHref = `/app/requests/new?provider=${encodeURIComponent(profile.slug)}`;

  return (
    <div className={`${ui("wrap")} ${styles("page")}`}>
      <nav aria-label={copy.web.shell.breadcrumb}>
        <ol className={ui("crumbs")}>
          <li>
            <Link href="/search">{t.backToSearch}</Link>
          </li>
          <li aria-current="page">{profile.tradingName}</li>
        </ol>
      </nav>

      <div className={styles("top")}>
        <header className={styles("header")}>
          <div className={styles("emblem")}>
            {logo ? (
              // Provider media is served from signed storage URLs, not Next image optimisation.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className={styles("logo")}
                src={logo.url}
                alt={logo.altText ?? `${profile.tradingName} logo`}
                width={140}
                height={140}
              />
            ) : (
              <span className={styles("crest")} aria-hidden="true">
                <Icon name={firstCategory ? CATEGORY_ICONS[firstCategory] : "shield"} size={56} />
              </span>
            )}
          </div>
          <div className={styles("headerBody")}>
            <div className={styles("titleRow")}>
              <h1 className={styles("name")}>{profile.tradingName}</h1>
              {verifiedCount > 0 ? (
                <span className={`${ui("pill")} ${ui("pillVerified")} ${styles("titlePill")}`}>
                  <Icon name="check" size={16} /> {t.evidenceChecked}
                </span>
              ) : null}
            </div>
            <ul className={styles("facts")}>
              <li>
                <Icon name="tools" size={20} />
                {profile.categories.map((category) => CATEGORY_LABELS[category]).join(", ")}
              </li>
              {serviceArea ? (
                <li>
                  <Icon name="pin" size={20} />
                  <span>
                    <span className="visually-hidden">{t.serviceArea}: </span>
                    {serviceArea}
                  </span>
                </li>
              ) : null}
              {statusBranch ? (
                <li>
                  <Icon name="clock" size={20} />
                  <span>
                    {t.openingHours}:{" "}
                    <strong
                      className={styles("status")}
                      data-open={statusBranch.hours.status.isOpen ? "true" : undefined}
                    >
                      {openingStatusLabel(statusBranch.hours.status)}
                    </strong>
                  </span>
                </li>
              ) : null}
            </ul>
            {profile.description ? (
              <p className={styles("description")}>{profile.description}</p>
            ) : null}
            {profile.vehicleTypes.length > 0 ? (
              <p className={styles("vehicles")}>
                <Icon name="car" size={18} />
                {fill(t.vehicles, {
                  types: profile.vehicleTypes.map((v) => VEHICLE_TYPE_LABELS[v]).join(", "),
                })}
              </p>
            ) : null}

            <section className={styles("evidence")} aria-labelledby="verification-heading">
              <h2 id="verification-heading" className="visually-hidden">
                {t.verifiedTitle}
              </h2>
              <ul className={styles("evidenceList")}>
                {profile.verification.map((badge) => (
                  <li
                    key={badge.badgeType}
                    data-verified={badge.status === "verified" ? "true" : undefined}
                  >
                    <span className={styles("evidenceMark")} aria-hidden="true">
                      <Icon name={badge.status === "verified" ? "shield" : "clock"} size={30} />
                    </span>
                    <span>
                      <strong>{verificationLabel(badge.badgeType, badge.status)}</strong>{" "}
                      {badge.status === "verified" && badge.expiresAt ? (
                        <small>{fill(t.badgeUntil, { date: formatDate(badge.expiresAt) })}</small>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </header>

        <aside className={`${ui("card")} ${styles("quote")}`} aria-labelledby="quote-heading">
          <div className={styles("quoteHead")}>
            <span className={styles("quoteIcon")} aria-hidden="true">
              <SiteIcon name="calendar" size={30} />
            </span>
            <div>
              <h2 id="quote-heading">{t.requestQuote}</h2>
              <p>{t.quoteIntro}</p>
            </div>
          </div>
          <ButtonLink large block href={requestHref}>
            <Icon name="arrow" size={18} /> {t.requestQuote}
          </ButtonLink>
          <p className={styles("free")}>
            <SiteIcon name="lock" size={16} />
            {t.freeToAsk}
          </p>
          <ul className={styles("benefits")}>
            <li>
              <Icon name="users" size={26} />
              <span>
                <strong>{t.onlyThemTitle}</strong>
                {t.onlyThemBody}
              </span>
            </li>
            <li>
              <Icon name="shield" size={26} />
              <span>
                <strong>{t.choiceTitle}</strong>
                {t.choiceBody}
              </span>
            </li>
          </ul>
          <ContactDetails slug={profile.slug} />
        </aside>
      </div>

      <div className={styles("cards")}>
        <section
          id="services"
          aria-labelledby="services-heading"
          className={`${ui("card")} ${styles("panel")} ${styles("services")}`}
        >
          <h2 id="services-heading" className={styles("panelTitle")}>
            <Icon name="tools" size={24} /> {t.services}
          </h2>
          <p className={styles("panelNote")}>{localizeFixed(profile.catalog.disclaimer)}</p>
          {profile.catalog.offerings.length === 0 ? (
            <p className={styles("empty")}>{t.noServices}</p>
          ) : (
            <div className="table-wrap" tabIndex={0} role="region" aria-label={t.services}>
              <table className={styles("priceTable")}>
                <caption className="visually-hidden">{t.services}</caption>
                <thead className="visually-hidden">
                  <tr>
                    <th scope="col">{t.service}</th>
                    <th scope="col">{t.indicativePrice}</th>
                  </tr>
                </thead>
                <tbody>
                  {profile.catalog.offerings.map((offering) => (
                    <tr key={offering.id}>
                      <td>
                        <strong>{offering.name}</strong>
                        {offering.description ? <span>{offering.description}</span> : null}
                      </td>
                      <td className={styles("price")}>{offering.price.label}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section
          id="hours"
          aria-labelledby="branches-heading"
          className={`${ui("card")} ${styles("panel")} ${styles("branches")}`}
        >
          <h2 id="branches-heading" className={styles("panelTitle")}>
            <Icon name="pin" size={24} /> {t.branches}
          </h2>
          <ul className={styles("branchList")}>
            {profile.branches.map((branch) => {
              const today = weekday(branch.hours.status.localTime);
              return (
                <li key={branch.id} className={styles("branch")}>
                  <div className={styles("branchRow")}>
                    <Icon name="pin" size={22} />
                    <div className={styles("branchText")}>
                      <h3>{branch.name}</h3>
                      <p>
                        {[branch.addressLine1, branch.locality, branch.region, branch.countryCode]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                      {branch.location.approximate ? <small>{t.addressAfterSignIn}</small> : null}
                      {branch.serviceRadiusKm ? (
                        <small>{fill(t.travelsUpTo, { km: branch.serviceRadiusKm })}</small>
                      ) : null}
                    </div>
                    <strong
                      className={styles("status")}
                      data-open={branch.hours.status.isOpen ? "true" : undefined}
                    >
                      {openingStatusLabel(branch.hours.status)}
                    </strong>
                  </div>
                  {branch.hours.weekly ? (
                    <details className={styles("week")}>
                      <summary>{t.weeklyHours}</summary>
                      <table className={styles("hours")}>
                        <caption className="visually-hidden">{t.weeklyHours}</caption>
                        <tbody>
                          {DAYS.map((day) => {
                            const intervals = branch.hours.weekly?.[day] ?? [];
                            const isToday = day === today;
                            return (
                              <tr key={day} data-today={isToday ? "true" : undefined}>
                                <th scope="row">
                                  {DAY_NAMES[day]}
                                  {isToday ? (
                                    <span className={styles("today")}>{t.today}</span>
                                  ) : null}
                                </th>
                                <td>
                                  {intervals.length === 0
                                    ? t.closed
                                    : intervals.map((i) => `${i.opens}–${i.closes}`).join(", ")}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      <p>{fill(t.localTimes, { timeZone: branch.timeZone })}</p>
                    </details>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>

        <section
          aria-labelledby="photos-heading"
          className={`${ui("card")} ${styles("panel")} ${styles("photos")}`}
        >
          <h2 id="photos-heading" className={styles("panelTitle")}>
            <SiteIcon name="camera" size={24} /> {t.photos}
          </h2>
          {gallery.length > 0 ? (
            <ul className={styles("gallery")}>
              {gallery.map((photo) => (
                <li key={photo.url}>
                  {/* Provider media is served from signed storage URLs. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.url} alt={photo.altText ?? ""} loading="lazy" />
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles("noPhotos")}>
              <SiteIcon name="camera" size={30} />
              {t.noPhotos}
            </p>
          )}
        </section>
      </div>

      <footer className={styles("trust")}>
        <p className={styles("trustNote")}>
          <Icon name="shield" size={22} />
          {t.verificationNote}
        </p>
        <p>{fill(t.published, { date: formatDate(profile.publishedAt) })}</p>
        <Link className={styles("trustLink")} href="/how-it-works">
          <Icon name="shield" size={20} />
          {t.howVerification}
          <Icon name="arrow" size={16} />
        </Link>
      </footer>
    </div>
  );
}

/** The weekday key of a local `YYYY-MM-DDTHH:MM` time ("mon" … "sun"). */
function weekday(localTime: string): (typeof DAYS)[number] | null {
  const date = new Date(`${localTime.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return DAYS[(date.getUTCDay() + 6) % 7] ?? null;
}

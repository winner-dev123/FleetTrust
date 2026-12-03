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
import { Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { CATEGORY_ICONS } from "@/lib/category-icons";
import { formatDate } from "@fleettrust/types";
import { publicApi } from "@/lib/public-api";
import { serverLocale } from "@/lib/locale-server";

import { ContactDetails } from "./contact-details";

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

/** Public provider profile: what they offer, where, when, and what FleetTrust verified. */
export default async function ProviderPage(props: PageProps<"/providers/[slug]">) {
  await serverLocale();
  const { slug } = await props.params;
  const profile = await loadProfile(slug);
  const t = copy.web.provider;
  const logo = profile.media.find((m) => m.kind === "logo");
  const firstCategory = profile.categories[0];
  // Hours in the side panel only when there is one branch; otherwise see each branch card.
  const onlyBranch = profile.branches.length === 1 ? profile.branches[0] : undefined;
  const statusBranch = profile.branches.find((b) => b.hours.status.known);
  const verifiedCount = profile.verification.filter((b) => b.status === "verified").length;
  const serviceArea = [...new Set(profile.branches.map((b) => b.locality).filter(Boolean))].join(
    ", ",
  );
  const allSections: ({ id: string; label: string } | null)[] = [
    profile.description ? { id: "overview", label: t.tabOverview } : null,
    { id: "services", label: t.tabServices },
    { id: "hours", label: t.tabHours },
    { id: "verification", label: t.verification },
  ];
  const sections = allSections.filter(
    (section): section is { id: string; label: string } => section !== null,
  );

  return (
    <div className="container profile-page">
      <Link className="back-link" href="/search">
        <span aria-hidden="true">←</span> {t.backToSearch}
      </Link>
      <header className="profile-header">
        {logo ? (
          // Provider media is served from signed storage URLs, not Next image optimisation.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="profile-header__logo"
            src={logo.url}
            alt={logo.altText ?? `${profile.tradingName} logo`}
            width={76}
            height={76}
          />
        ) : (
          <span className="profile-header__avatar" aria-hidden="true">
            <Icon name={firstCategory ? CATEGORY_ICONS[firstCategory] : "car"} size={38} />
          </span>
        )}
        <div className="profile-header__body">
          {verifiedCount > 0 ? (
            <span className="verified-label">
              <Icon name="shield" size={14} /> {t.evidenceChecked}
            </span>
          ) : null}
          <h1>{profile.tradingName}</h1>
          <ul className="profile-chips">
            {profile.categories.map((category) => (
              <li key={category}>
                <Icon name={CATEGORY_ICONS[category]} size={15} />
                {CATEGORY_LABELS[category]}
              </li>
            ))}
            {serviceArea ? (
              <li>
                <Icon name="pin" size={15} />
                {serviceArea}
              </li>
            ) : null}
            {statusBranch ? (
              <li
                className="profile-chips__status"
                data-open={statusBranch.hours.status.isOpen ? "true" : undefined}
              >
                {openingStatusLabel(statusBranch.hours.status)}
              </li>
            ) : null}
          </ul>
        </div>
        <div className="profile-header__actions">
          <ButtonLink large href={`/app/requests/new?provider=${encodeURIComponent(profile.slug)}`}>
            {t.requestQuote} <Icon name="arrow" size={18} />
          </ButtonLink>
          <ButtonLink variant="secondary" href="#contact-heading">
            {t.contactButton}
          </ButtonLink>
        </div>
      </header>

      <nav className="profile-tabs" aria-label={t.onThisPage}>
        <ul>
          {sections.map((section) => (
            <li key={section.id}>
              <a href={`#${section.id}`}>{section.label}</a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="profile-grid">
        <div className="stack stack--lg">
          {profile.description ? (
            <section id="overview" aria-labelledby="about-heading" className="profile-section">
              <h2 id="about-heading">{t.about}</h2>
              <p style={{ whiteSpace: "pre-line" }}>{profile.description}</p>
              {profile.vehicleTypes.length > 0 ? (
                <p className="small">
                  {fill(t.vehicles, {
                    types: profile.vehicleTypes.map((v) => VEHICLE_TYPE_LABELS[v]).join(", "),
                  })}
                </p>
              ) : null}
            </section>
          ) : null}

          <section
            id="services"
            aria-labelledby="services-heading"
            className="profile-section stack"
          >
            <h2 id="services-heading">{t.services}</h2>
            <Notice>
              <p className="small">{localizeFixed(profile.catalog.disclaimer)}</p>
            </Notice>
            {profile.catalog.offerings.length === 0 ? (
              <p className="muted">{t.noServices}</p>
            ) : (
              <div className="table-wrap" tabIndex={0} role="region" aria-label={t.services}>
                <table className="table price-table">
                  <caption className="visually-hidden">{t.services}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t.service}</th>
                      <th scope="col" className="price-table__price">
                        {t.indicativePrice}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.catalog.offerings.map((offering) => (
                      <tr key={offering.id}>
                        <td>
                          <strong>{offering.name}</strong>
                          {offering.description ? (
                            <span className="small muted" style={{ display: "block" }}>
                              {offering.description}
                            </span>
                          ) : null}
                        </td>
                        <td className="price-table__price">{offering.price.label}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section id="hours" aria-labelledby="branches-heading" className="profile-section stack">
            <h2 id="branches-heading">{t.branches}</h2>
            <div className="grid">
              {profile.branches.map((branch) => {
                const today = weekday(branch.hours.status.localTime);
                return (
                  <article key={branch.id} className="card stack branch-card" style={{ gap: 10 }}>
                    <h3 className="card__title">{branch.name}</h3>
                    <p className="profile-fact">
                      <Icon name="pin" size={18} />
                      <span>
                        {[branch.addressLine1, branch.locality, branch.region, branch.countryCode]
                          .filter(Boolean)
                          .join(", ")}
                        {branch.location.approximate ? <small>{t.addressAfterSignIn}</small> : null}
                      </span>
                    </p>
                    <p className="profile-fact">
                      <Icon name="clock" size={18} />
                      <span>
                        <strong
                          className="open-status"
                          data-open={branch.hours.status.isOpen ? "true" : undefined}
                        >
                          {openingStatusLabel(branch.hours.status)}
                        </strong>
                        {branch.serviceRadiusKm ? (
                          <small>{fill(t.travelsUpTo, { km: branch.serviceRadiusKm })}</small>
                        ) : null}
                      </span>
                    </p>
                    {branch.hours.weekly ? (
                      <>
                        <table className="hours-table">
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
                                      <span className="hours-table__today">{t.today}</span>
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
                        <p className="small muted" style={{ margin: 0 }}>
                          {fill(t.localTimes, { timeZone: branch.timeZone })}
                        </p>
                      </>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </section>

          <section
            id="verification"
            aria-labelledby="verification-heading"
            className="profile-section stack"
          >
            <h2 id="verification-heading">{t.verifiedTitle}</h2>
            <ul className="evidence-list">
              {profile.verification.map((badge) => (
                <li
                  key={badge.badgeType}
                  data-verified={badge.status === "verified" ? "true" : undefined}
                >
                  <span className="evidence-list__mark" aria-hidden="true">
                    <Icon name={badge.status === "verified" ? "check" : "clock"} size={16} />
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
            <p className="small muted" style={{ margin: 0 }}>
              {t.verificationNote}
            </p>
          </section>
        </div>

        <aside className="profile-aside stack" aria-labelledby="details-heading">
          <h2 id="details-heading" className="card__title">
            {t.details}
          </h2>
          {serviceArea ? (
            <p className="profile-fact">
              <Icon name="pin" size={18} />
              <span>
                <strong>{t.serviceArea}</strong>
                {serviceArea}
              </span>
            </p>
          ) : null}
          {onlyBranch ? (
            <p className="profile-fact">
              <Icon name="clock" size={18} />
              <span>
                <strong>{t.openingHours}</strong>
                {openingStatusLabel(onlyBranch.hours.status)}
              </span>
            </p>
          ) : null}
          <ContactDetails slug={profile.slug} />
        </aside>
      </div>

      <p className="small muted profile-page__published">
        {fill(t.published, { date: formatDate(profile.publishedAt) })}
      </p>
    </div>
  );
}

/** The weekday key of a local `YYYY-MM-DDTHH:MM` time ("mon" … "sun"). */
function weekday(localTime: string): (typeof DAYS)[number] | null {
  const date = new Date(`${localTime.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return DAYS[(date.getUTCDay() + 6) % 7] ?? null;
}

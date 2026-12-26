import { copy, fill } from "@fleettrust/copy";
import { EMPLOYMENT_TYPES, JOB_ROLES, type PublicJob } from "@fleettrust/types";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { EmptyState } from "@/components/feedback";
import { formatDate, titleCase } from "@fleettrust/types";
import { publicApi } from "@/lib/public-api";
import { Icon, type IconName } from "@/components/icon";
import { PHOTOS } from "@/lib/photos";
import { serverLocale } from "@/lib/locale-server";

import roadPhoto from "../../../../public/images/photo-coastal-road.webp";
import uiModule from "../public.module.css";
import { SiteIcon } from "../site-icons";
import stylesModule from "./jobs.module.css";
import { moduleClasses } from "../module-classes";

const ui = moduleClasses(uiModule);
const styles = moduleClasses(stylesModule);

export const dynamic = "force-dynamic";
// Room for an API cold start (25 s client timeout, ADR-0037).
export const maxDuration = 60;

export async function generateMetadata(): Promise<Metadata> {
  await serverLocale();
  return {
    title: copy.web.jobs.title,
    description: copy.web.jobs.description,
  };
}

const pick = <T extends string>(values: readonly T[], value: unknown): T | undefined =>
  values.find((candidate) => candidate === value);

const ROLE_ICONS: Record<PublicJob["role"], IconName> = {
  driver: "car",
  mechanic: "wrench",
  dispatcher: "message",
  fleet_manager: "users",
  other: "briefcase",
};

/**
 * Public job board (road transport only), after the jobs mockup: a two-line headline beside a
 * road photo, three ticks, then one card holding the filters and the jobs in two columns. The
 * filter form is a plain GET form, so it works without JavaScript.
 */
export default async function JobsPage(props: PageProps<"/jobs">) {
  await serverLocale();
  const t = copy.web.jobs;
  const params = await props.searchParams;
  const q = typeof params["q"] === "string" ? params["q"].trim().slice(0, 100) : "";
  const role = pick(JOB_ROLES, params["role"]);
  const employmentType = pick(EMPLOYMENT_TYPES, params["employmentType"]);
  const verifiedOnly = params["verifiedOnly"] === "true";
  const offset = Math.min(1000, Math.max(0, Number(params["offset"]) || 0));
  const page = await publicApi().jobs({
    ...(q.length >= 2 ? { q } : {}),
    ...(role ? { role } : {}),
    ...(employmentType ? { employmentType } : {}),
    ...(verifiedOnly ? { verifiedOnly: "true" as const } : {}),
    offset,
  });

  const filtered = q !== "" || role !== undefined || employmentType !== undefined || verifiedOnly;
  // Nothing posted yet (not just nothing matching): invite fleets to post the first job.
  const boardEmpty = page.items.length === 0 && !filtered && offset === 0;

  const next = new URLSearchParams();
  if (q) next.set("q", q);
  if (role) next.set("role", role);
  if (employmentType) next.set("employmentType", employmentType);
  if (verifiedOnly) next.set("verifiedOnly", "true");
  if (page.nextOffset !== null) next.set("offset", String(page.nextOffset));

  const ticks: readonly [IconName, string, string][] = [
    ["shield", t.tickVerifiedTitle, t.tickVerifiedBody],
    ["check", t.tickFreeTitle, t.tickFreeBody],
    ["user", t.tickPrivateTitle, t.tickPrivateBody],
  ];

  return (
    <div className={styles("page")}>
      <section className={`${ui("wrap")} ${styles("hero")}`} aria-labelledby="jobs-title">
        <div>
          <h1 id="jobs-title" className={ui("display")}>
            <span>{t.heroTitle}</span>
            <span className={ui("accent")}>{t.heroAccent}</span>
          </h1>
          <p className={ui("lede")}>{t.intro}</p>
          <ul className={styles("ticks")}>
            {ticks.map(([icon, title, body]) => (
              <li key={title}>
                <Icon name={icon} size={30} />
                <span>
                  <strong>{title}</strong>
                  <small>{body}</small>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className={styles("heroPhoto")}>
          <Image
            className={ui("photo")}
            src={roadPhoto}
            alt=""
            fill
            priority
            sizes="(max-width: 900px) 100vw, 44vw"
          />
        </div>
      </section>

      <div className={ui("wrap")}>
        {boardEmpty ? (
          <section
            className={`${ui("card")} ${styles("firstPost")}`}
            aria-labelledby="first-post-title"
          >
            <div className={styles("firstPhotos")} aria-hidden="true">
              {[PHOTOS.workshopOwner, PHOTOS.safePullout, PHOTOS.workshopTeam].map((photo) => (
                <Image
                  key={photo.src}
                  className={ui("photo")}
                  src={photo}
                  alt=""
                  sizes="(max-width: 760px) 33vw, 180px"
                />
              ))}
            </div>
            <div>
              <p className={ui("eyebrow")}>{t.startKicker}</p>
              <h2 id="first-post-title">{t.startTitle}</h2>
              <p className={styles("muted")}>{t.startBody}</p>
              <Link className="btn btn--primary" href="/app">
                {t.startCta} <Icon name="arrow" size={16} />
              </Link>
            </div>
          </section>
        ) : (
          <section className={`${ui("card")} ${styles("board")}`} aria-labelledby="filter-title">
            <form role="search" action="/jobs" method="get" className={styles("filters")}>
              <h2 id="filter-title" className={styles("filterTitle")}>
                <Icon name="sliders" size={22} /> {t.filterTitle}
              </h2>
              <div className={styles("fields")}>
                <div className="field">
                  <label className="field__label" htmlFor="job-q">
                    {t.keywords}
                  </label>
                  <input id="job-q" name="q" className="input" defaultValue={q} maxLength={100} />
                </div>
                <div className="field">
                  <label className="field__label" htmlFor="job-role">
                    {t.role}
                  </label>
                  <select id="job-role" name="role" className="input" defaultValue={role ?? ""}>
                    <option value="">{t.anyRole}</option>
                    {JOB_ROLES.map((value) => (
                      <option key={value} value={value}>
                        {titleCase(value)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="field__label" htmlFor="job-type">
                    {t.type}
                  </label>
                  <select
                    id="job-type"
                    name="employmentType"
                    className="input"
                    defaultValue={employmentType ?? ""}
                  >
                    <option value="">{t.anyType}</option>
                    {EMPLOYMENT_TYPES.map((value) => (
                      <option key={value} value={value}>
                        {titleCase(value)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className={styles("formEnd")}>
                  <div className="checkbox">
                    <input
                      id="job-verified"
                      type="checkbox"
                      name="verifiedOnly"
                      value="true"
                      defaultChecked={verifiedOnly}
                    />
                    <label htmlFor="job-verified">{t.verifiedOnly}</label>
                  </div>
                  <div className={styles("buttons")}>
                    <button type="submit" className="btn btn--primary">
                      <Icon name="search" size={18} /> {t.search}
                    </button>
                    {filtered ? (
                      <Link className={ui("arrowLink")} href="/jobs">
                        {t.clearFilters}
                      </Link>
                    ) : null}
                  </div>
                </div>
              </div>
            </form>

            {page.items.length === 0 ? (
              <EmptyState title={t.emptyTitle}>
                <p>{t.emptyBody}</p>
              </EmptyState>
            ) : (
              <ul className={styles("jobs")}>
                {page.items.map((job) => (
                  <li key={job.id} className={styles("job")}>
                    <span className={styles("jobTile")} aria-hidden="true">
                      <Icon name={ROLE_ICONS[job.role]} size={34} />
                    </span>
                    <div className={styles("jobBody")}>
                      <h3 className={styles("jobTitle")}>
                        <Link href={`/jobs/${job.id}`}>{job.title}</Link>
                      </h3>
                      <p className={styles("employer")}>
                        <Icon name="shield" size={18} />
                        <span>{job.employer.name}</span>
                        <span
                          className={`${ui("pill")} ${
                            job.employer.verified ? ui("pillVerified") : ui("pillCaution")
                          } ${styles("jobPill")}`}
                        >
                          {job.employer.verified
                            ? copy.web.job.businessVerified
                            : copy.web.job.businessNotVerified}
                        </span>
                      </p>
                      <p className={styles("where")}>
                        <Icon name="pin" size={18} />
                        {job.locality}, {job.countryCode} • {titleCase(job.employmentType)}
                      </p>
                    </div>
                    <div className={styles("jobSide")}>
                      <strong className={styles("salary")}>
                        {job.salary?.label ?? t.salaryNotAdvertised}
                      </strong>
                      <span className={styles("closes")}>
                        <Icon name="clock" size={16} />
                        {fill(t.closes, { date: formatDate(job.closesOn) })}
                      </span>
                      <span className={styles("viewJob")} aria-hidden="true">
                        {t.viewJob} <Icon name="arrow" size={16} />
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {page.nextOffset !== null ? (
              <p className={styles("more")}>
                <Link className="btn btn--secondary" href={`/jobs?${next.toString()}`}>
                  {t.more}
                </Link>
              </p>
            ) : null}
          </section>
        )}

        <section className={styles("safe")} aria-labelledby="safe-title">
          <span className={styles("safeIcon")} aria-hidden="true">
            <Icon name="alert" size={30} />
          </span>
          <div>
            <h2 id="safe-title">{t.safeTitle}</h2>
            <p>{t.safeBody}</p>
          </div>
          <SiteIcon name="lock" size={28} />
        </section>
      </div>
    </div>
  );
}

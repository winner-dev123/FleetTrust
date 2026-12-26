import { copy } from "@fleettrust/copy";
import { ApiError } from "@fleettrust/sdk";
import type { PublicJob } from "@fleettrust/types";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { Icon } from "@/components/icon";
import { ReportButton } from "@/components/report-button";
import { formatDate, titleCase, localizeFixed } from "@fleettrust/types";
import { publicApi } from "@/lib/public-api";
import { serverLocale } from "@/lib/locale-server";

import duskRoad from "../../../../../public/images/photo-dusk-road.webp";
import uiModule from "../../public.module.css";
import { SiteIcon } from "../../site-icons";
import stylesModule from "../jobs.module.css";
import detailModule from "./job.module.css";
import { ApplyForm } from "./apply-form";
import { moduleClasses } from "../../module-classes";

const ui = moduleClasses(uiModule);
const styles = moduleClasses(stylesModule);
const detail = moduleClasses(detailModule);

export const dynamic = "force-dynamic";
// Room for an API cold start (25 s client timeout, ADR-0037).
export const maxDuration = 60;

const loadJob = cache(async (id: string): Promise<PublicJob> => {
  try {
    return await publicApi().job(id);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
});

export async function generateMetadata(props: PageProps<"/jobs/[id]">): Promise<Metadata> {
  await serverLocale();
  const job = await loadJob((await props.params).id);
  return { title: `${job.title} · ${job.employer.name}` };
}

/**
 * One job, after the job-details mockup: breadcrumbs, the role as an eyebrow, a big serif title
 * with the employer's verification card beside it, the key facts in a row and the description;
 * a road photo and the "stay safe" card on the right. Applying needs a signed-in member.
 */
export default async function JobPage(props: PageProps<"/jobs/[id]">) {
  await serverLocale();
  const job = await loadJob((await props.params).id);
  const t = copy.web.job;
  return (
    <div className={`${ui("wrap")} ${detail("page")}`}>
      <div className={detail("main")}>
        <nav aria-label={copy.web.shell.breadcrumb}>
          <ol className={ui("crumbs")}>
            <li>
              <Link href="/jobs">{t.backToJobs}</Link>
            </li>
            <li aria-current="page">{job.title}</li>
          </ol>
        </nav>

        <header className={detail("header")}>
          <div>
            <p className={ui("eyebrow")}>{titleCase(job.role)}</p>
            <h1 className={detail("title")}>{job.title}</h1>
          </div>
          <div
            className={detail("employerCard")}
            data-verified={job.employer.verified ? "true" : undefined}
          >
            <Icon name="shield" size={34} />
            <span>
              <strong>{job.employer.verified ? t.businessVerified : t.businessNotVerified}</strong>
              <span>{job.employer.name}</span>
            </span>
          </div>
        </header>

        <ul className={detail("facts")}>
          <li>
            <Icon name="pin" size={20} />
            {job.locality}, {job.countryCode}
          </li>
          <li>
            <SiteIcon name="calendar" size={20} />
            <span>
              <span className="visually-hidden">{t.type}: </span>
              {titleCase(job.employmentType)}
            </span>
          </li>
          <li>
            <SiteIcon name="tag" size={20} />
            <span>
              <span className="visually-hidden">{t.salary}: </span>
              {job.salary?.label ?? t.notAdvertised}
            </span>
          </li>
        </ul>

        <section className={detail("section")} aria-labelledby="description-heading">
          <h2 id="description-heading">{t.about}</h2>
          <p className={detail("description")}>{job.description}</p>
          <dl className={detail("details")}>
            {job.licenceClasses.length > 0 ? (
              <div>
                <dt>{t.licence}</dt>
                <dd>{job.licenceClasses.join(", ")}</dd>
              </div>
            ) : null}
            <div>
              <dt>{t.closes}</dt>
              <dd>{formatDate(job.closesOn)}</dd>
            </div>
          </dl>
        </section>

        <ApplyForm jobId={job.id} />
      </div>

      <div className={detail("side")}>
        <div className={detail("photo")} aria-hidden="true">
          <Image
            className={ui("photo")}
            src={duskRoad}
            alt=""
            fill
            sizes="(max-width: 1000px) 100vw, 40vw"
          />
        </div>
        <section className={`${styles("safe")} ${detail("safe")}`} aria-labelledby="safe-heading">
          <span className={styles("safeIcon")} aria-hidden="true">
            <Icon name="alert" size={30} />
          </span>
          <div>
            <h2 id="safe-heading">{t.staySafe}</h2>
            <p>{localizeFixed(job.scamWarning)}</p>
            {job.employerNotice ? <p>{job.employerNotice}</p> : null}
          </div>
        </section>
        <div className={detail("report")}>
          <ReportButton targetType="job" targetId={job.id} what={copy.web.reportWhat.job} />
        </div>
      </div>
    </div>
  );
}

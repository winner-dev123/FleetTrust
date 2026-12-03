import { copy } from "@fleettrust/copy";
import { ApiError } from "@fleettrust/sdk";
import type { PublicJob } from "@fleettrust/types";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { Badge, Notice } from "@/components/feedback";
import { ReportButton } from "@/components/report-button";
import { formatDate, titleCase, localizeFixed } from "@fleettrust/types";
import { publicApi } from "@/lib/public-api";
import { serverLocale } from "@/lib/locale-server";

import { ApplyForm } from "./apply-form";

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

export default async function JobPage(props: PageProps<"/jobs/[id]">) {
  await serverLocale();
  const job = await loadJob((await props.params).id);
  return (
    <div className="container container--readable stack stack--lg detail-page">
      <Link className="back-link" href="/jobs">
        <span aria-hidden="true">←</span> {copy.web.job.backToJobs}
      </Link>
      <header className="stack" style={{ gap: 8 }}>
        <p className="page-hero__kicker">{titleCase(job.role)}</p>
        <h1>{job.title}</h1>
        <p className="muted" style={{ margin: 0 }}>
          {job.employer.name} · {job.locality}, {job.countryCode}
        </p>
        <div>
          <Badge tone={job.employer.verified ? "verified" : "caution"}>
            {job.employer.verified
              ? copy.web.job.businessVerified
              : copy.web.job.businessNotVerified}
          </Badge>
        </div>
      </header>
      <Notice tone="caution" title={copy.web.job.staySafe}>
        <p>{localizeFixed(job.scamWarning)}</p>
        {job.employerNotice ? <p>{job.employerNotice}</p> : null}
      </Notice>
      <dl className="card stack" style={{ gap: 8 }}>
        <div>
          <dt className="small muted">{copy.web.job.salary}</dt>
          <dd style={{ margin: 0 }}>{job.salary?.label ?? copy.web.job.notAdvertised}</dd>
        </div>
        <div>
          <dt className="small muted">{copy.web.job.type}</dt>
          <dd style={{ margin: 0 }}>
            {titleCase(job.employmentType)} · {titleCase(job.role)}
          </dd>
        </div>
        {job.licenceClasses.length > 0 ? (
          <div>
            <dt className="small muted">{copy.web.job.licence}</dt>
            <dd style={{ margin: 0 }}>{job.licenceClasses.join(", ")}</dd>
          </div>
        ) : null}
        <div>
          <dt className="small muted">{copy.web.job.closes}</dt>
          <dd style={{ margin: 0 }}>{formatDate(job.closesOn)}</dd>
        </div>
      </dl>
      <section aria-labelledby="description-heading">
        <h2 id="description-heading">{copy.web.job.about}</h2>
        <p style={{ whiteSpace: "pre-line" }}>{job.description}</p>
      </section>
      <ApplyForm jobId={job.id} />
      <ReportButton targetType="job" targetId={job.id} what={copy.web.reportWhat.job} />
    </div>
  );
}

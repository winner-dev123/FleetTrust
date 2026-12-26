"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import { EMPLOYMENT_TYPES, JOB_ROLES, JOB_STATUSES, jobWarnings } from "@fleettrust/types";
import Link from "next/link";
import { type SubmitEvent, use, useState } from "react";

import { Button } from "@/components/button";
import { SelectField, TextArea, TextField } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { EmptyBox } from "@/components/ui";
import { errorMessage } from "@fleettrust/sdk";
import { formatDate, titleCase } from "@fleettrust/types";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { BriefcaseIcon, pcls, SectionCard } from "../org-ui";

const t = copy.web.org.jobs;

type Role = (typeof JOB_ROLES)[number];
type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
type JobStatus = (typeof JOB_STATUSES)[number];

const STATUS_TONE: Partial<Record<JobStatus, "verified" | "caution">> = {
  published: "verified",
  draft: "caution",
};

/** Employer job listings: draft, publish (fee wording goes to moderation first), close. */
export default function EmployerJobsPage(props: PageProps<"/app/o/[orgId]/jobs">) {
  const { orgId } = use(props.params);
  const { api } = useSession();
  const jobs = useLoad(() => api.employerJobs(orgId), `jobs-${orgId}`);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [role, setRole] = useState<Role>("driver");
  const [employmentType, setEmploymentType] = useState<EmploymentType>("full_time");
  const [locality, setLocality] = useState("");
  const [countryCode, setCountryCode] = useState("ZA");
  const [closesOn, setClosesOn] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [query, setQuery] = useState("");
  const warnings = jobWarnings(`${title} ${description}`);

  const act = async (work: () => Promise<unknown>, done: string) => {
    try {
      await work();
      setMessage({ ok: true, text: done });
      jobs.reload();
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    }
  };

  function create(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (title.trim().length < 5 || description.trim().length < 50) {
      setMessage({ ok: false, text: t.tooShort });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(closesOn)) {
      setMessage({ ok: false, text: t.closingDateMissing });
      return;
    }
    void act(async () => {
      await api.createJob(orgId, {
        title: title.trim(),
        description: description.trim(),
        role,
        employmentType,
        locality: locality.trim(),
        countryCode: countryCode.trim().toUpperCase(),
        closesOn,
      });
      setTitle("");
      setDescription("");
    }, t.draftSaved);
  }

  const all = jobs.status === "ready" ? jobs.data : [];
  const needle = query.trim().toLowerCase();
  const shown = all.filter(
    (job) => needle === "" || `${job.title} ${job.locality}`.toLowerCase().includes(needle),
  );
  const counts = JOB_STATUSES.map((status) => ({
    status,
    count: all.filter((job) => job.status === status).length,
  })).filter((entry) => entry.count > 0);

  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      {message ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}

      <SectionCard
        id="jobs-new"
        icon={<BriefcaseIcon size={26} />}
        title={t.newJob}
        lead={t.newJobLead}
      >
        <form className={pcls("formStack")} onSubmit={create} noValidate>
          <div className={pcls("formColumns")}>
            <div className={pcls("formStack")}>
              <TextField
                label={t.jobTitle}
                required
                maxLength={120}
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value);
                }}
              />
              <TextArea
                label={t.descriptionLabel}
                hint={t.descriptionHint}
                required
                rows={7}
                maxLength={5000}
                value={description}
                onChange={(event) => {
                  setDescription(event.target.value);
                }}
              />
              <p className={pcls("counter")}>
                {fill(copy.web.org.profile.characters, {
                  count: description.length,
                  max: 5000,
                })}
              </p>
            </div>
            <div className={pcls("formGrid")}>
              <SelectField
                label={t.role}
                required
                value={role}
                onChange={(event) => {
                  setRole(JOB_ROLES.find((r) => r === event.target.value) ?? "driver");
                }}
                options={JOB_ROLES.map((value) => ({ value, label: titleCase(value) }))}
              />
              <SelectField
                label={t.type}
                required
                value={employmentType}
                onChange={(event) => {
                  setEmploymentType(
                    EMPLOYMENT_TYPES.find((type) => type === event.target.value) ?? "full_time",
                  );
                }}
                options={EMPLOYMENT_TYPES.map((value) => ({ value, label: titleCase(value) }))}
              />
              <TextField
                label={t.town}
                required
                maxLength={80}
                value={locality}
                onChange={(event) => {
                  setLocality(event.target.value);
                }}
              />
              <TextField
                label={t.countryCode}
                required
                maxLength={2}
                value={countryCode}
                onChange={(event) => {
                  setCountryCode(event.target.value);
                }}
              />
              <div className={pcls("full")}>
                <TextField
                  label={t.closingDate}
                  type="date"
                  required
                  value={closesOn}
                  onChange={(event) => {
                    setClosesOn(event.target.value);
                  }}
                />
              </div>
            </div>
          </div>
          {warnings.length > 0 ? (
            <Notice tone="caution">
              <p>{t.feeWarning}</p>
            </Notice>
          ) : null}
          <div className={pcls("formFoot")}>
            <Button type="submit">
              <Icon name="file" size={18} />
              {t.saveDraft}
            </Button>
            <p className={pcls("footnote")}>
              <Icon name="shield" size={18} />
              {t.reviewNote}
            </p>
          </div>
        </form>
      </SectionCard>

      <SectionCard
        id="jobs-list"
        title={t.listings}
        lead={
          counts.length > 0 ? (
            <span className={pcls("countChips")}>
              {counts.map((entry) => (
                <span key={entry.status}>
                  {titleCase(entry.status)} <strong>{entry.count}</strong>
                </span>
              ))}
            </span>
          ) : undefined
        }
        actions={
          all.length > 0 ? (
            <div className={pcls("search")}>
              <TextField
                label={t.search}
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                }}
              />
            </div>
          ) : undefined
        }
      >
        {jobs.status === "loading" ? <Loading /> : null}
        {jobs.status === "error" ? <ErrorNotice error={jobs.error} onRetry={jobs.reload} /> : null}
        {jobs.status === "ready" ? (
          all.length === 0 ? (
            <EmptyBox icon="briefcase">
              <p>{t.empty}</p>
            </EmptyBox>
          ) : shown.length === 0 ? (
            <EmptyBox icon="search">
              <p>{t.noMatch}</p>
            </EmptyBox>
          ) : (
            <ul className={pcls("listingRows")}>
              {shown.map((job) => (
                <li key={job.id} className={pcls("listingRow")}>
                  <span className={pcls("listingStatus")}>
                    <Badge tone={STATUS_TONE[job.status] ?? "neutral"}>
                      {titleCase(job.status)}
                    </Badge>
                  </span>
                  <span className={pcls("listingMark")} aria-hidden="true">
                    <BriefcaseIcon size={24} />
                  </span>
                  <div className={pcls("listingMain")}>
                    <h3 className={pcls("listingTitle")}>{job.title}</h3>
                    <p className={pcls("muted")}>
                      {[titleCase(job.role), titleCase(job.employmentType), job.locality].join(
                        " · ",
                      )}
                    </p>
                    {job.moderationNote ? (
                      <p className={pcls("caution")}>
                        {fill(t.moderator, { note: job.moderationNote })}
                      </p>
                    ) : null}
                  </div>
                  <div className={pcls("listingInfo")}>
                    <p>
                      <Icon name="users" size={18} />
                      {plural(job.applications.total, t.summary, {
                        locality: job.locality,
                        date: formatDate(job.closesOn),
                        submitted: job.applications.submitted,
                      })}
                    </p>
                    {job.salary ? <p className={pcls("muted")}>{job.salary.label}</p> : null}
                  </div>
                  <div className={pcls("listingActions")}>
                    {job.status === "draft" || job.status === "rejected" ? (
                      <Button
                        onClick={() => void act(() => api.publishJob(orgId, job.id), t.submitted)}
                      >
                        {fill(t.publish, { title: job.title })}
                      </Button>
                    ) : null}
                    {job.status === "published" ? (
                      <>
                        <Link className={pcls("textLink")} href={`/jobs/${job.id}`}>
                          {t.viewListing}
                          <span className="visually-hidden">: {job.title}</span>
                        </Link>
                        <Button
                          variant="secondary"
                          onClick={() => void act(() => api.closeJob(orgId, job.id), t.closed)}
                        >
                          {fill(t.close, { title: job.title })}
                        </Button>
                      </>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )
        ) : null}
      </SectionCard>
    </>
  );
}

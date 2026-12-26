"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import {
  formatDate,
  titleCase,
  type MyOrganization,
  type VerificationCaseDto,
} from "@fleettrust/types";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/button";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { errorMessage } from "@fleettrust/sdk";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { cls, HomeHeader, ProgressBar } from "./org-dashboard";

const t = copy.web.org.provider;

const STEP_LINKS: Record<string, { label: string; path: string }> = {
  basics: {
    get label() {
      return t.stepBasics;
    },
    path: "profile",
  },
  categories: {
    get label() {
      return t.stepCategories;
    },
    path: "profile",
  },
  vehicles: {
    get label() {
      return t.stepVehicles;
    },
    path: "profile",
  },
  contact: {
    get label() {
      return t.stepContact;
    },
    path: "profile",
  },
  branches: {
    get label() {
      return t.stepBranches;
    },
    path: "branches",
  },
  catalog: {
    get label() {
      return t.stepCatalog;
    },
    path: "services",
  },
  hours: {
    get label() {
      return t.stepHours;
    },
    path: "branches",
  },
  media: {
    get label() {
      return t.stepMedia;
    },
    path: "profile",
  },
};

/** Inquiries still waiting for this provider's answer. */
const WAITING = new Set(["pending", "viewed"]);

/** Eye, for "Publish your profile". */
function EyeIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/** Upload arrow on the publish button. */
function UploadIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 15V4M7 9l5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
    </svg>
  );
}

/** Provider home: greeting, the setup checklist, verification, inquiries and publishing. */
export function ProviderOverview({ membership }: { membership: MyOrganization }) {
  const { api } = useSession();
  const orgId = membership.organization.id;
  const base = `/app/o/${orgId}`;
  const canManage = membership.permissions.includes("profile.manage");
  const canRespond = membership.permissions.includes("requests.respond");
  const data = useLoad(async () => {
    const [profile, cases, inquiries] = await Promise.all([
      api.providerProfile(orgId),
      api.verificationCases(orgId).catch(() => []),
      canRespond ? api.inquiries(orgId).catch(() => null) : Promise.resolve(null),
    ]);
    return { profile, cases, inquiries };
  }, `provider-${orgId}`);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function publish() {
    setBusy(true);
    setMessage(null);
    try {
      await api.publishProviderProfile(orgId);
      setMessage({ ok: true, text: t.published });
      data.reload();
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    } finally {
      setBusy(false);
    }
  }

  const name = membership.organization.name;
  const profile = data.status === "ready" ? data.data.profile : null;

  return (
    <>
      <HomeHeader
        kicker={t.kicker}
        title={fill(t.greeting, { name })}
        documentTitle={name}
        lede={<p>{t.lede}</p>}
        side={
          profile ? (
            <p className={cls("statusPill")} data-state={profile.status}>
              <span className={cls("statusDot")} aria-hidden="true" />
              {profile.status === "published"
                ? t.visible
                : profile.status === "hidden"
                  ? t.hidden
                  : t.draft}
            </p>
          ) : null
        }
      />
      {message ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}
      {data.status === "loading" ? <Loading /> : null}
      {data.status === "error" ? <ErrorNotice error={data.error} onRetry={data.reload} /> : null}
      {data.status === "ready" && profile ? (
        <>
          <div className={cls("rowWide")}>
            <section className={cls("card", "checklistCard")} aria-labelledby="org-checklist">
              <Checklist
                steps={profile.steps}
                canPublish={profile.canPublish}
                canManage={canManage}
                base={base}
              />
            </section>
            <section className={cls("card")} aria-labelledby="org-verification">
              <Verification cases={data.data.cases} />
            </section>
          </div>

          <div className={cls("rowEven")}>
            {data.data.inquiries ? (
              <section className={cls("card", "inquiriesCard")} aria-labelledby="org-inquiries">
                <h2 id="org-inquiries" className={cls("cardTitle")}>
                  <span className={cls("cardIcon")}>
                    <Icon name="message" size={22} />
                  </span>
                  {t.inquiriesTitle}
                </h2>
                <div className={cls("inquiriesBody")}>
                  <div>
                    <p className={cls("bigNumber")}>
                      {
                        data.data.inquiries.filter(
                          (inquiry) =>
                            inquiry.status === "open" && WAITING.has(inquiry.recipientStatus),
                        ).length
                      }
                    </p>
                    <p className={cls("bigLabel")}>{t.inquiriesWaiting}</p>
                    <p className={cls("muted")}>
                      {plural(data.data.inquiries.length, t.inquiriesTotal)}
                    </p>
                  </div>
                  <span className={cls("illustration")} aria-hidden="true">
                    <Icon name="inbox" size={44} />
                  </span>
                </div>
                <Link className={cls("cardLink")} href={`${base}/inquiries`}>
                  {t.goToInquiries}
                  <Icon name="arrow" size={18} />
                </Link>
              </section>
            ) : null}

            <section className={cls("card", "publishCard")} aria-labelledby="org-publish">
              <div className={cls("publishText")}>
                <h2 id="org-publish" className={cls("cardTitle")}>
                  <span className={cls("cardIcon")}>
                    <EyeIcon />
                  </span>
                  {t.publishTitle}
                </h2>
                <p className={cls("muted")}>
                  {profile.status === "published"
                    ? profile.hasUnpublishedChanges
                      ? t.unpublishedChanges
                      : profile.publishedAt
                        ? fill(t.publishedOn, { date: formatDate(profile.publishedAt) })
                        : t.published
                    : profile.canPublish
                      ? t.readyToPublish
                      : t.finishFirst}
                </p>
                {canManage ? (
                  <div>
                    <Button
                      onClick={() => void publish()}
                      busy={busy}
                      disabled={!profile.canPublish}
                    >
                      <UploadIcon />
                      {profile.status === "published" ? t.publishChanges : t.publishProfile}
                    </Button>
                  </div>
                ) : null}
              </div>
              <div className={cls("publishSide")}>
                <span className={cls("screen")} aria-hidden="true">
                  <span className={cls("screenAvatar")}>
                    <Icon name="user" size={22} />
                  </span>
                  <span className={cls("screenLines")} />
                </span>
                {profile.slug && profile.status === "published" ? (
                  <Link className={cls("cardLink")} href={`/providers/${profile.slug}`}>
                    {t.viewPublic}
                    <Icon name="next" size={18} />
                  </Link>
                ) : null}
              </div>
            </section>
          </div>
        </>
      ) : null}
    </>
  );
}

function Checklist({
  steps,
  canPublish,
  canManage,
  base,
}: {
  steps: { id: string; complete: boolean; issues: { path: string; message: string }[] }[];
  canPublish: boolean;
  canManage: boolean;
  base: string;
}) {
  const done = steps.filter((step) => step.complete).length;
  const total = steps.length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  return (
    <>
      <div className={cls("checklistHead")}>
        <div>
          <h2 id="org-checklist" className={cls("cardTitle")}>
            {t.checklist}
          </h2>
          <p className={cls("muted")}>{canPublish ? t.readyToPublish : t.finishFirst}</p>
        </div>
        <div className={cls("progress")}>
          <span className={cls("progressLabel")}>{t.progressLabel}</span>
          <span className={cls("progressRow")}>
            <span className={cls("percent")}>{fill(t.percent, { percent })}</span>
            <ProgressBar value={done} max={total} />
          </span>
          <span className={cls("progressText")}>{fill(t.progress, { done, total })}</span>
        </div>
      </div>
      {steps.length > 0 ? (
        <ol className={cls("checklist")}>
          {steps.map((step) => {
            const link = STEP_LINKS[step.id];
            return (
              <li key={step.id} data-done={step.complete ? "true" : undefined}>
                <span className={cls("checkMark")} aria-hidden="true">
                  {step.complete ? <Icon name="check" size={16} /> : null}
                </span>
                <span className={cls("checkText")}>
                  <strong>{link?.label ?? titleCase(step.id)}</strong>
                  {step.issues.map((issue) => (
                    <span key={`${issue.path}-${issue.message}`}>{issue.message}</span>
                  ))}
                </span>
                {step.complete ? (
                  <span className={cls("complete")}>
                    {t.done}
                    <span className={cls("completeMark")} aria-hidden="true">
                      <Icon name="check" size={14} />
                    </span>
                  </span>
                ) : link && canManage ? (
                  <Link className={cls("fixLink")} href={`${base}/${link.path}`}>
                    {t.fix}
                    <span className="visually-hidden">: {link.label}</span>
                    <Icon name="arrow" size={16} />
                  </Link>
                ) : (
                  <span className={cls("toDo")}>{t.toDo}</span>
                )}
              </li>
            );
          })}
        </ol>
      ) : null}
    </>
  );
}

function Verification({ cases }: { cases: readonly VerificationCaseDto[] }) {
  const approved = cases.filter((entry) => entry.status === "approved");
  const latest = approved
    .map((entry) => entry.decidedAt)
    .filter((date): date is string => date !== null)
    .sort()
    .at(-1);
  const state = approved.length > 0 ? "good" : cases.length > 0 ? "pending" : "none";
  return (
    <>
      <h2 id="org-verification" className={cls("cardTitle")}>
        <span className={cls("cardIcon")}>
          <Icon name="shield" size={22} />
        </span>
        {t.verification}
      </h2>
      <div className={cls("verification")}>
        <span className={cls("seal")} data-state={state} aria-hidden="true">
          <Icon name={state === "good" ? "check" : "shield"} size={40} />
        </span>
        <div className={cls("verificationText")}>
          <p className={cls("verificationTitle")} data-state={state}>
            {state === "good"
              ? t.verifiedTitle
              : state === "pending"
                ? t.inProgressTitle
                : t.notVerifiedTitle}
          </p>
          {cases.length === 0 ? (
            <p className={cls("muted")}>{t.noVerification}</p>
          ) : (
            <ul className={cls("caseList")}>
              {cases.map((entry) => (
                <li key={entry.id}>
                  <span>{titleCase(entry.badgeType)}</span>
                  <Badge tone={entry.status === "approved" ? "verified" : "neutral"}>
                    {titleCase(entry.status)}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <p className={cls("verificationNote")}>{t.verificationBody}</p>
      {latest ? (
        <p className={cls("verificationFoot")}>
          <Icon name="calendar" size={20} />
          {fill(t.lastDecision, { date: formatDate(latest) })}
        </p>
      ) : null}
    </>
  );
}

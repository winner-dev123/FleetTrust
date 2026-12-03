"use client";

import { copy, fill } from "@fleettrust/copy";
import type { MyOrganization } from "@fleettrust/types";
import Link from "next/link";
import { useState } from "react";

import { Button, ButtonLink } from "@/components/button";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { errorMessage } from "@fleettrust/sdk";
import { formatDate, titleCase } from "@fleettrust/types";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { cls, OrgHero, Panel, Shortcuts } from "./org-dashboard";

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

/** A ring showing how many setup steps are done (the text next to it says the same in words). */
function ProgressRing({ done, total }: { done: number; total: number }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const share = total === 0 ? 0 : done / total;
  return (
    <svg className={cls("ring")} viewBox="0 0 84 84" width="84" height="84" aria-hidden="true">
      <circle className={cls("ringTrack")} cx="42" cy="42" r={radius} />
      <circle
        className={cls("ringValue")}
        cx="42"
        cy="42"
        r={radius}
        strokeDasharray={`${String(circumference * share)} ${String(circumference)}`}
        transform="rotate(-90 42 42)"
      />
      <text x="42" y="47" textAnchor="middle" className={cls("ringText")}>
        {`${String(done)}/${String(total)}`}
      </text>
    </svg>
  );
}

/** Provider workspace: profile status and publishing, the setup checklist, verification. */
export function ProviderOverview({ membership }: { membership: MyOrganization }) {
  const { api } = useSession();
  const orgId = membership.organization.id;
  const data = useLoad(async () => {
    const [profile, cases] = await Promise.all([
      api.providerProfile(orgId),
      api.verificationCases(orgId).catch(() => []),
    ]);
    return { profile, cases };
  }, `provider-${orgId}`);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const canManage = membership.permissions.includes("profile.manage");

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

  const profile = data.status === "ready" ? data.data.profile : null;
  const done = profile ? profile.steps.filter((step) => step.complete).length : 0;
  const total = profile ? profile.steps.length : 0;

  return (
    <>
      <OrgHero
        kicker={t.kicker}
        title={membership.organization.name}
        meta={
          profile ? (
            <>
              <Badge tone={profile.status === "published" ? "verified" : "neutral"}>
                {titleCase(profile.status)}
              </Badge>
              {profile.publishedAt ? (
                <span>{fill(t.publishedOn, { date: formatDate(profile.publishedAt) })}</span>
              ) : null}
              {profile.hasUnpublishedChanges ? <span>{t.unpublishedChanges}</span> : null}
              {profile.slug && profile.status === "published" ? (
                <Link href={`/providers/${profile.slug}`}>{t.viewPublic}</Link>
              ) : null}
            </>
          ) : (
            <span>{t.description}</span>
          )
        }
        actions={
          profile && canManage ? (
            <Button onClick={() => void publish()} busy={busy} disabled={!profile.canPublish}>
              {profile.status === "published" ? t.publishChanges : t.publishProfile}
            </Button>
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
          <div className={cls("columns")}>
            <Panel id="org-checklist" icon="check" title={t.checklist}>
              <div className={cls("progress")}>
                <ProgressRing done={done} total={total} />
                <div>
                  <p className={cls("progressTitle")}>{fill(t.progress, { done, total })}</p>
                  <p className={cls("progressNote")}>
                    {profile.canPublish ? t.readyToPublish : t.finishFirst}
                  </p>
                </div>
              </div>
              <ol className={cls("checklist")}>
                {profile.steps.map((step, index) => {
                  const link = STEP_LINKS[step.id];
                  return (
                    <li key={step.id} data-done={step.complete ? "true" : undefined}>
                      <span className={cls("checkMark")} aria-hidden="true">
                        {step.complete ? <Icon name="check" size={16} /> : String(index + 1)}
                      </span>
                      <span className={cls("checkText")}>
                        <strong>{link?.label ?? titleCase(step.id)}</strong>{" "}
                        <span className="visually-hidden">{step.complete ? t.done : t.toDo}</span>
                        {step.issues.map((issue) => (
                          <span key={`${issue.path}-${issue.message}`} className="small muted">
                            {issue.message}
                          </span>
                        ))}
                      </span>
                      {link && canManage && !step.complete ? (
                        <Link className={cls("fixLink")} href={`/app/o/${orgId}/${link.path}`}>
                          {t.fix}
                          <Icon name="arrow" size={16} />
                        </Link>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </Panel>

            <Panel
              id="org-verification"
              icon="shield"
              title={t.verification}
              link={{ href: `/app/o/${orgId}/usage`, label: t.planUsage }}
            >
              <p className={cls("panelIntro")}>{t.verificationBody}</p>
              {data.data.cases.length === 0 ? (
                <p className={cls("empty")}>{t.noVerification}</p>
              ) : (
                <ul className={cls("rows")}>
                  {data.data.cases.map((verification) => (
                    <li key={verification.id}>
                      <span>{titleCase(verification.badgeType)}</span>
                      <Badge tone={verification.status === "approved" ? "verified" : "neutral"}>
                        {titleCase(verification.status)}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          <Shortcuts membership={membership} title={t.shortcuts} />
        </>
      ) : null}
      {data.status !== "ready" ? (
        <div className="cluster">
          <ButtonLink variant="secondary" href={`/app/o/${orgId}/usage`}>
            {t.planUsage}
          </ButtonLink>
        </div>
      ) : null}
    </>
  );
}

"use client";

import { copy, fill } from "@fleettrust/copy";
import { errorMessage } from "@fleettrust/sdk";
import {
  type BillingAccount,
  CAPABILITIES,
  CAPABILITY_KEYS,
  type CapabilityKey,
  formatDate,
} from "@fleettrust/types";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/button";
import { ConfirmAction } from "@/components/confirm-action";
import { SelectField, TextField } from "@/components/field";
import { Badge, ErrorNotice, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { UsageMeter } from "@/components/layout";
import { EmptyBox } from "@/components/ui";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { CardHead, cx, Disc, ExtraIcon } from "../admin-ui";

const t = copy.web.admin.billing;

type SubjectType = "user" | "organization";

const capabilityLabel = (key: string) =>
  (CAPABILITY_KEYS as readonly string[]).includes(key)
    ? CAPABILITIES[key as CapabilityKey].label
    : key;

/**
 * Billing operators (ADR-0008): plans are assigned after billing is confirmed outside
 * FleetTrust (the reference is required); the app never takes or checks payments.
 */
export default function BillingPage() {
  const { api } = useSession();
  const plans = useLoad(() => api.billingPlans(), "billing-plans");
  const [type, setType] = useState<SubjectType>("organization");
  const [id, setId] = useState("");
  const [account, setAccount] = useState<BillingAccount | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [planVersionId, setPlanVersionId] = useState("");
  const [reference, setReference] = useState("");
  const [graceDays, setGraceDays] = useState("14");
  const [overrideKey, setOverrideKey] = useState<CapabilityKey>(
    CAPABILITY_KEYS[0] ?? "service_requests.daily",
  );
  const [overrideLimit, setOverrideLimit] = useState("");
  const [overrideReason, setOverrideReason] = useState("");

  const subject = { type, id: id.trim() };
  const refresh = async () => {
    setAccount(await api.billingAccount(subject));
  };
  const act = async (work: () => Promise<void>, done: string) => {
    setMessage(null);
    try {
      await work();
      await refresh();
      setMessage({ ok: true, text: done });
    } catch (failure) {
      setMessage({ ok: false, text: errorMessage(failure) });
    }
  };

  const versions =
    plans.status === "ready"
      ? plans.data.flatMap((plan) =>
          plan.versions
            .filter((v) => v.status === "published")
            .map((v) => ({
              value: v.id,
              label: fill(t.planOption, {
                name: plan.name,
                version: v.version,
                audience: plan.audience,
              }),
            })),
        )
      : [];
  const activeOverrides = account ? account.overrides.filter((o) => o.revokedAt === null) : [];

  return (
    <>
      <header className={`page-header ${cx("header")}`}>
        <title>{`${t.title} · FleetTrust`}</title>
        <div>
          <h1>{t.title}</h1>
          <p className="muted page-header__lede">{t.description}</p>
        </div>
        {account ? (
          <div className={cx("headerSide")}>
            <div className={cx("card")} style={{ gap: 4, padding: "14px 18px" }}>
              <div className={cx("cardHead")} style={{ alignItems: "center" }}>
                <Disc icon={account.entitlements.subject.type === "user" ? "user" : "building"} />
                <div className={cx("cardHeadText")}>
                  <p>{account.entitlements.subject.type === "user" ? t.person : t.organization}</p>
                  <strong>{account.entitlements.subject.id}</strong>
                </div>
                <Badge
                  tone={account.entitlements.plan.source === "assignment" ? "verified" : "neutral"}
                >
                  {account.entitlements.plan.name}
                </Badge>
              </div>
            </div>
          </div>
        ) : null}
      </header>

      {plans.status === "error" ? <ErrorNotice error={plans.error} onRetry={plans.reload} /> : null}

      <section className={cx("card")} aria-labelledby="billing-find">
        <CardHead id="billing-find" icon="search" title={t.find} subtitle={t.findHint} />
        <form
          className={cx("searchRow")}
          onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
            event.preventDefault();
            void act(refresh, t.loaded);
          }}
        >
          <TextField
            label={t.id}
            value={id}
            onChange={(event) => {
              setId(event.target.value);
            }}
          />
          <SelectField
            label={t.type}
            options={[
              { value: "organization", label: t.organization },
              { value: "user", label: t.person },
            ]}
            value={type}
            onChange={(event) => {
              setType(event.target.value === "user" ? "user" : "organization");
            }}
          />
          <Button type="submit">
            <Icon name="search" size={18} />
            {t.load}
          </Button>
        </form>
      </section>

      {message ? (
        <Notice tone={message.ok ? "success" : "danger"} live="polite">
          <p>{message.text}</p>
        </Notice>
      ) : null}

      {account ? (
        <>
          <div className={cx("columns")}>
            <section className={cx("card")} aria-labelledby="billing-assign">
              <CardHead
                id="billing-assign"
                icon="file"
                title={t.assignments}
                subtitle={t.assignSubtitle}
              />
              {account.assignments.length === 0 ? (
                <p className="small muted">{t.noAssignments}</p>
              ) : (
                <ul className="row-list">
                  {account.assignments.map((a) => (
                    <li className="row" key={a.id}>
                      <div className="row__inner">
                        <span className="row__text">
                          <span className="row__title">
                            {fill(t.assignment, {
                              plan: a.planCode,
                              version: a.planVersion,
                              date: formatDate(a.startsAt),
                              reference: a.externalReference,
                            })}
                          </span>
                          {a.endedAt ? (
                            <span className="row__detail">
                              {fill(t.ended, { date: formatDate(a.endedAt) })}
                            </span>
                          ) : null}
                        </span>
                        <span className="row__trailing">
                          {a.endedAt ? (
                            <Badge>{t.endedPill}</Badge>
                          ) : (
                            <ConfirmAction
                              label={t.endAssignment}
                              phrase="END"
                              consequence={t.endConsequence}
                              onConfirm={async () => {
                                await api.endPlanAssignment(a.id, null, "plan.end_assignment");
                                await refresh();
                                setMessage({ ok: true, text: t.assignmentEnded });
                              }}
                            />
                          )}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <form
                className="stack"
                onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
                  event.preventDefault();
                  void act(async () => {
                    await api.assignPlan({
                      subject,
                      planVersionId,
                      externalReference: reference.trim(),
                      graceDays: Number(graceDays),
                    });
                  }, t.assigned);
                }}
              >
                <h3 className="card__title">{t.assignTitle}</h3>
                <SelectField
                  label={t.plan}
                  options={[{ value: "", label: t.choosePlan }, ...versions]}
                  value={planVersionId}
                  onChange={(event) => {
                    setPlanVersionId(event.target.value);
                  }}
                />
                <div className={cx("fieldRow")}>
                  <TextField
                    label={t.reference}
                    hint={t.referenceHint}
                    value={reference}
                    onChange={(event) => {
                      setReference(event.target.value);
                    }}
                  />
                  <TextField
                    label={t.graceDays}
                    type="number"
                    min={0}
                    max={90}
                    value={graceDays}
                    onChange={(event) => {
                      setGraceDays(event.target.value);
                    }}
                  />
                </div>
                <div className={cx("formActions")}>
                  <Button type="submit" disabled={!planVersionId || reference.trim() === ""}>
                    {t.assign}
                  </Button>
                </div>
              </form>
            </section>

            <section className={cx("card")} aria-labelledby="billing-overrides">
              <CardHead
                id="billing-overrides"
                icon="sliders"
                title={t.overrides}
                subtitle={t.overridesSubtitle}
              />
              {activeOverrides.length === 0 ? (
                <EmptyBox icon="sliders">
                  <p>{t.noOverrides}</p>
                </EmptyBox>
              ) : (
                <div className="table-wrap" tabIndex={0} role="region" aria-label={t.overrides}>
                  <table className="table">
                    <caption className="visually-hidden">{t.overrides}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{t.limit}</th>
                        <th scope="col">{t.newLimit}</th>
                        <th scope="col">{t.reason}</th>
                        <th scope="col">
                          <span className="visually-hidden">{t.actions}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeOverrides.map((o) => (
                        <tr key={o.id}>
                          <td>{capabilityLabel(o.key)}</td>
                          <td>{o.limit ?? t.unlimited}</td>
                          <td>{o.reason}</td>
                          <td>
                            <Button
                              variant="ghost"
                              onClick={() =>
                                void act(async () => {
                                  await api.revokeQuotaOverride(o.id);
                                }, t.overrideRemoved)
                              }
                            >
                              {t.removeOverride}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <form
                className="stack"
                onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
                  event.preventDefault();
                  void act(async () => {
                    await api.setQuotaOverride({
                      subject,
                      key: overrideKey,
                      limit: overrideLimit.trim() === "" ? null : Number(overrideLimit),
                      reason: overrideReason.trim(),
                    });
                  }, t.overrideSet);
                }}
              >
                <h3 className="card__title">{t.setOverrideTitle}</h3>
                <div className={cx("fieldRow")}>
                  <SelectField
                    label={t.limit}
                    options={CAPABILITY_KEYS.map((key) => ({
                      value: key,
                      label: CAPABILITIES[key].label,
                    }))}
                    value={overrideKey}
                    onChange={(event) => {
                      setOverrideKey(
                        CAPABILITY_KEYS.find((k) => k === event.target.value) ?? overrideKey,
                      );
                    }}
                  />
                  <TextField
                    label={t.newLimit}
                    hint={t.newLimitHint}
                    type="number"
                    min={0}
                    value={overrideLimit}
                    onChange={(event) => {
                      setOverrideLimit(event.target.value);
                    }}
                  />
                </div>
                <TextField
                  label={t.reason}
                  value={overrideReason}
                  onChange={(event) => {
                    setOverrideReason(event.target.value);
                  }}
                />
                <div className={cx("formActions")}>
                  <Button
                    type="submit"
                    variant="secondary"
                    disabled={overrideReason.trim().length < 3}
                  >
                    <Icon name="plus" size={18} />
                    {t.setOverride}
                  </Button>
                </div>
              </form>
              <p className={cx("note")}>
                <ExtraIcon name="info" size={18} />
                {t.overridesNote}
              </p>
            </section>
          </div>

          <section className={cx("card")} aria-labelledby="billing-usage">
            <CardHead
              id="billing-usage"
              icon="chart"
              title={fill(t.currentPlan, { name: account.entitlements.plan.name })}
              subtitle={fill(t.usagePeriod, {
                period: account.entitlements.period,
                zone: account.entitlements.timeZone,
              })}
            />
            <div className={cx("fieldRow")} style={{ alignItems: "start" }}>
              {account.entitlements.entitlements.map((e) => (
                <UsageMeter
                  key={e.key}
                  label={capabilityLabel(e.key)}
                  used={e.used}
                  limit={e.limit}
                  note={
                    e.source === "override"
                      ? t.fromOverride
                      : e.source === "grace"
                        ? t.fromGrace
                        : undefined
                  }
                />
              ))}
            </div>
          </section>
        </>
      ) : null}
    </>
  );
}

"use client";

import { copy, fill, plural } from "@fleettrust/copy";
import {
  formatDate,
  STAFF_ROLE_LABELS,
  STAFF_ROLE_SCOPES,
  STAFF_ROLES,
  type StaffRole,
} from "@fleettrust/types";
import { useState } from "react";

import { ConfirmAction } from "@/components/confirm-action";
import { SelectField, TextField } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { PageHeader } from "@/components/layout";
import { EmptyBox } from "@/components/ui";
import { useAdmin } from "@/lib/admin-context";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { CardHead, cx, Disc, initials } from "../admin-ui";

const t = copy.web.admin.staff;

const ROLE_OPTIONS = STAFF_ROLES.map((role) => ({ value: role, label: STAFF_ROLE_LABELS[role] }));

/** One dot colour per role, so a long table scans quickly; the role name carries the meaning. */
const ROLE_DOTS: Record<StaffRole, string> = {
  super_admin: "var(--color-primary)",
  verification_reviewer: "var(--color-verified)",
  billing_operator: "var(--color-caution)",
  trust_safety_moderator: "var(--color-accent)",
  support_agent: "var(--color-text-muted)",
};

/** Super admins grant and revoke staff roles. Nobody changes their own roles. */
export default function StaffPage() {
  const { api } = useSession();
  const me = useAdmin();
  const staff = useLoad(() => api.staffMembers(), "admin-staff");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<StaffRole>("support_agent");
  const [done, setDone] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [show, setShow] = useState<StaffRole | "all">("all");

  const rows =
    staff.status === "ready"
      ? staff.data.flatMap((member) => member.roles.map((held) => ({ member, held })))
      : [];
  const needle = query.trim().toLowerCase();
  const visible = rows.filter(
    ({ member, held }) =>
      (show === "all" || held.role === show) &&
      (needle === "" ||
        (member.displayName ?? "").toLowerCase().includes(needle) ||
        (member.email ?? "").toLowerCase().includes(needle)),
  );

  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      {done ? (
        <Notice tone="success" live="polite">
          <p>{done}</p>
        </Notice>
      ) : null}

      <section className={cx("card")}>
        <CardHead icon="plus" title={t.grant} subtitle={t.signedInOnce} />
        <div className={cx("fieldRow")}>
          <TextField
            label={t.email}
            type="email"
            required
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
          <SelectField
            label={t.role}
            options={ROLE_OPTIONS}
            required
            value={role}
            hint={STAFF_ROLE_SCOPES[role]}
            onChange={(event) => {
              setRole(STAFF_ROLES.find((r) => r === event.target.value) ?? "support_agent");
            }}
          />
        </div>
        {email.trim() !== "" ? (
          <div>
            <ConfirmAction
              label={fill(t.grantRole, { role: STAFF_ROLE_LABELS[role] })}
              phrase={email.trim().toLowerCase()}
              consequence={fill(t.grantConsequence, {
                email: email.trim(),
                scope: STAFF_ROLE_SCOPES[role],
              })}
              undoNote={t.grantUndo}
              onConfirm={async () => {
                staff.setData(
                  await api.grantStaffRole(email.trim().toLowerCase(), role, "staff.grant"),
                );
                setDone(fill(t.granted, { role: STAFF_ROLE_LABELS[role], email: email.trim() }));
                setEmail("");
              }}
            />
          </div>
        ) : (
          <p className="small muted">{t.grantHint}</p>
        )}
      </section>

      {staff.status === "loading" ? <Loading /> : null}
      {staff.status === "error" ? <ErrorNotice error={staff.error} onRetry={staff.reload} /> : null}
      {staff.status === "ready" ? (
        <section className={cx("tableCard")}>
          <div className={cx("tableHead")}>
            <h2>
              {t.current}
              <span className={cx("count")}>{rows.length}</span>
            </h2>
            <div className={cx("tableTools")}>
              <TextField
                label={t.search}
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                }}
              />
              <SelectField
                label={t.show}
                options={[{ value: "all", label: t.allRoles }, ...ROLE_OPTIONS]}
                value={show}
                onChange={(event) => {
                  setShow(STAFF_ROLES.find((r) => r === event.target.value) ?? "all");
                }}
              />
            </div>
          </div>
          <div className="table-wrap" tabIndex={0} role="region" aria-label={t.current}>
            <table className="table">
              <caption className="visually-hidden">{t.current}</caption>
              <thead>
                <tr>
                  <th scope="col">{t.person}</th>
                  <th scope="col">{t.role}</th>
                  <th scope="col">{t.since}</th>
                  <th scope="col">{t.action}</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(({ member, held }) => (
                  <tr key={`${member.userId}-${held.role}`}>
                    <td>
                      <span className={cx("person")}>
                        <span className={cx("avatar")} aria-hidden="true">
                          {initials(member.displayName, member.email)}
                        </span>
                        <span className={cx("cellMain")}>
                          <strong>{member.displayName ?? "—"}</strong>
                          <span className={cx("cellSub")}>{member.email ?? t.noEmail}</span>
                        </span>
                      </span>
                    </td>
                    <td>
                      <span
                        className={cx("roleName")}
                        style={{ ["--dot" as string]: ROLE_DOTS[held.role] }}
                      >
                        {STAFF_ROLE_LABELS[held.role]}
                      </span>
                      <span className={cx("roleSub")}>{STAFF_ROLE_SCOPES[held.role]}</span>
                    </td>
                    <td className={cx("nowrap")}>{formatDate(held.since)}</td>
                    <td>
                      {member.userId === me.userId ? (
                        <Badge>{t.you}</Badge>
                      ) : (
                        <ConfirmAction
                          label={fill(t.revokeRole, { role: STAFF_ROLE_LABELS[held.role] })}
                          phrase={member.email ?? "REVOKE"}
                          consequence={fill(t.revokeConsequence, {
                            who: member.email ?? t.thisPerson,
                          })}
                          undoNote={t.revokeUndo}
                          onConfirm={async () => {
                            staff.setData(
                              await api.revokeStaffRole(member.userId, held.role, "staff.revoke"),
                            );
                            setDone(
                              fill(t.revoked, {
                                role: STAFF_ROLE_LABELS[held.role],
                                who: member.email ?? t.thePerson,
                              }),
                            );
                          }}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {visible.length === 0 ? (
            <div className={cx("tableEmpty")}>
              <EmptyBox icon="users">
                <p>{t.noMatches}</p>
              </EmptyBox>
            </div>
          ) : null}
          <p className={cx("tableFoot")}>
            {plural(rows.length, t.showing, { shown: visible.length })}
          </p>
        </section>
      ) : null}

      <section className={cx("strip")}>
        <Disc icon="shield" />
        <div className={cx("stripText")}>
          <h2>{t.accessTitle}</h2>
          <p>{t.accessBody}</p>
        </div>
      </section>
    </>
  );
}

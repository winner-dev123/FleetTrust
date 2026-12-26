"use client";

import { copy, fill } from "@fleettrust/copy";
import { ROLES_BY_KIND, type Role } from "@fleettrust/types";
import { type SubmitEvent, use, useState } from "react";

import { Button } from "@/components/button";
import { SelectField, TextField } from "@/components/field";
import { Badge, ErrorNotice, Loading, Notice } from "@/components/feedback";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/layout";
import { EmptyBox } from "@/components/ui";
import { errorMessage } from "@fleettrust/sdk";
import { formatDate, titleCase } from "@fleettrust/types";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { WithMembership } from "../org";
import { Avatar, MailIcon, pcls, SectionCard, TrashIcon } from "../org-ui";

const t = copy.web.org.members;

/** Members and invitations. Inviting needs `invitations.manage`; the API enforces every rule. */
export default function MembersPage(props: PageProps<"/app/o/[orgId]/members">) {
  const { orgId } = use(props.params);
  const { api } = useSession();
  const data = useLoad(async () => {
    const [members, invitations] = await Promise.all([
      api.listMembers(orgId),
      api.listInvitations(orgId).catch(() => []),
    ]);
    return { members, invitations };
  }, `members-${orgId}`);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("staff");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [link, setLink] = useState<string | null>(null);

  return (
    <WithMembership orgId={orgId}>
      {(membership) => {
        const roles: Role[] = ROLES_BY_KIND[membership.organization.kind].filter(
          (r) => r !== "owner",
        );
        const canInvite = membership.permissions.includes("invitations.manage");

        async function invite(event: SubmitEvent<HTMLFormElement>) {
          event.preventDefault();
          try {
            const created = await api.createInvitation(orgId, {
              email: email.trim(),
              role: roles.includes(role) ? role : (roles[0] ?? "staff"),
            });
            setEmail("");
            setLink(`${window.location.origin}${created.acceptPath}`);
            setMessage({
              ok: true,
              text: fill(t.invitationCreated, {
                email: created.invitation.email,
                date: formatDate(created.invitation.expiresAt),
              }),
            });
            data.reload();
          } catch (failure) {
            setLink(null);
            setMessage({ ok: false, text: errorMessage(failure) });
          }
        }

        async function revoke(id: string, address: string) {
          try {
            await api.revokeInvitation(orgId, id);
            setLink(null);
            setMessage({ ok: true, text: fill(t.revoked, { email: address }) });
            data.reload();
          } catch (failure) {
            setMessage({ ok: false, text: errorMessage(failure) });
          }
        }

        const members = data.status === "ready" ? data.data.members : [];
        const memberRoles = [...new Set(members.map((member) => member.role))];
        const shown = members.filter(
          (member) => roleFilter === "all" || member.role === roleFilter,
        );

        return (
          <>
            <PageHeader
              title={fill(t.title, { name: membership.organization.name })}
              description={t.description}
            />
            {message ? (
              <Notice tone={message.ok ? "success" : "danger"} live="polite">
                <p>{message.text}</p>
              </Notice>
            ) : null}
            {data.status === "loading" ? <Loading /> : null}
            {data.status === "error" ? (
              <ErrorNotice error={data.error} onRetry={data.reload} />
            ) : null}
            {data.status === "ready" ? (
              <SectionCard
                id="members-team"
                icon="users"
                title={t.members}
                lead={t.membersLead}
                actions={
                  memberRoles.length > 1 ? (
                    <SelectField
                      label={t.roleFilter}
                      value={roleFilter}
                      onChange={(event) => {
                        setRoleFilter(event.target.value);
                      }}
                      options={[
                        { value: "all", label: t.allRoles },
                        ...memberRoles.map((value) => ({ value, label: titleCase(value) })),
                      ]}
                    />
                  ) : undefined
                }
              >
                <div className={pcls("flatTable")}>
                  <div className="table-wrap" tabIndex={0} role="region" aria-label={t.members}>
                    <table className="table">
                      <caption className="visually-hidden">{t.members}</caption>
                      <thead>
                        <tr>
                          <th scope="col">{t.name}</th>
                          <th scope="col">{t.role}</th>
                          <th scope="col">{t.joined}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shown.map((member) => (
                          <tr key={member.membershipId}>
                            <td>
                              <span className={pcls("person")}>
                                <Avatar name={member.displayName ?? member.email ?? "?"} />
                                <span className={pcls("personText")}>
                                  <strong>{member.displayName ?? "—"}</strong>
                                  {member.email ? <span>{member.email}</span> : null}
                                </span>
                              </span>
                            </td>
                            <td>
                              <span className={pcls("rolePill")}>{titleCase(member.role)}</span>
                            </td>
                            <td>{formatDate(member.joinedAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </SectionCard>
            ) : null}

            {canInvite || (data.status === "ready" && data.data.invitations.length > 0) ? (
              <SectionCard
                id="members-invite"
                icon={<MailIcon size={26} />}
                title={t.invite}
                lead={t.inviteNote}
              >
                {canInvite ? (
                  <div className={pcls("invitePanel")}>
                    <form
                      className={pcls("formStack")}
                      onSubmit={(event) => void invite(event)}
                      noValidate
                    >
                      <div className={pcls("formGrid")}>
                        <TextField
                          label={t.email}
                          type="email"
                          required
                          autoComplete="off"
                          value={email}
                          onChange={(event) => {
                            setEmail(event.target.value);
                          }}
                        />
                        <SelectField
                          label={t.role}
                          required
                          value={role}
                          onChange={(event) => {
                            setRole(roles.find((r) => r === event.target.value) ?? "staff");
                          }}
                          options={roles.map((value) => ({ value, label: titleCase(value) }))}
                        />
                      </div>
                      <div>
                        <Button type="submit">
                          <Icon name="plus" size={18} />
                          {t.send}
                        </Button>
                      </div>
                    </form>
                    <div className={pcls("inviteLink")}>
                      <h3 className={pcls("subTitle")}>{t.invitationLink}</h3>
                      {link ? (
                        <TextField
                          label={t.invitationLink}
                          readOnly
                          value={link}
                          onFocus={(event) => {
                            event.target.select();
                          }}
                        />
                      ) : (
                        <p className={pcls("muted")}>{t.linkLater}</p>
                      )}
                    </div>
                  </div>
                ) : null}

                {data.status === "ready" ? (
                  <div className={pcls("pendingBox")}>
                    <h3 className={pcls("subTitle")}>{t.pending}</h3>
                    {data.data.invitations.length === 0 ? (
                      <EmptyBox icon="users">
                        <p>{t.noPending}</p>
                      </EmptyBox>
                    ) : (
                      <ul className={pcls("pendingList")}>
                        {data.data.invitations.map((invitation) => (
                          <li key={invitation.id}>
                            <span className={pcls("person")}>
                              <Avatar name={invitation.email} />
                              <span className={pcls("personText")}>
                                <strong>{invitation.email}</strong>
                                <span>
                                  {fill(t.pendingLine, {
                                    role: titleCase(invitation.role),
                                    date: formatDate(invitation.expiresAt),
                                  })}
                                </span>
                              </span>
                            </span>
                            <Badge tone="caution">{t.pendingPill}</Badge>
                            {canInvite ? (
                              <Button
                                variant="secondary"
                                onClick={() => void revoke(invitation.id, invitation.email)}
                              >
                                <TrashIcon size={18} />
                                {t.revoke}
                                <span className="visually-hidden">: {invitation.email}</span>
                              </Button>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : null}
              </SectionCard>
            ) : null}
          </>
        );
      }}
    </WithMembership>
  );
}

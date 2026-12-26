import {
  and,
  appointments,
  articleComments,
  branches,
  articles,
  communityGroupMembers,
  communityGroups,
  conversationStates,
  conversations,
  type Database,
  desc,
  pushDevices,
  eq,
  type Executor,
  inArray,
  memberSanctions,
  jobApplications,
  jobs,
  isNull,
  memberships,
  moderationActions,
  type NotificationRow,
  notifications,
  organizations,
  type OutboxEvent,
  partInquiries,
  providerProfiles,
  providerReferrals,
  serviceRequestRecipients,
  serviceRequests,
  sql,
  type User,
  users,
  vehicles,
} from "@fleettrust/db";
import {
  hasPermission,
  type InboxDto,
  localStamp,
  type MessagingPreferences,
  type NotificationDto,
  NOTIFICATION_KINDS,
  type Role,
} from "@fleettrust/types";
import { Inject, Injectable, Logger } from "@nestjs/common";

import { DATABASE, type DatabaseProvider } from "../../database/database.module.js";
import { PUSH_SENDER, type PushMessage, type PushSender } from "../../platform/push/index.js";
import { REALTIME_BUS, type RealtimeBus } from "../../platform/realtime/index.js";
import { SocialService } from "../community/index.js";
import { MessagingService } from "../messaging/index.js";
import { VehiclesService } from "../vehicles/index.js";

type Kind = (typeof NOTIFICATION_KINDS)[number];
type Category = "messages" | "requests" | "community";
/** Work to do after the event's transaction commits (push, realtime). */
export type Effect = () => Promise<void>;

const FALLBACK_NAME = "FleetTrust member";
const PUSH_PREF: Record<Category, keyof MessagingPreferences> = {
  messages: "pushMessages",
  requests: "pushRequests",
  community: "pushCommunity",
};

const str = (value: unknown): string | null => (typeof value === "string" ? value : null);

/**
 * Turns domain events from the outbox into inbox notifications, realtime inbox updates and push
 * notifications (F-054, ADR-0024). Inbox rows are idempotent per event, so a retried event
 * doesn't notify twice. Opt-outs: per-category push switches, muted conversations, blocks.
 * New messages aren't inbox rows: the unread conversation is the notification.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger("Notifications");

  constructor(
    @Inject(DATABASE) private readonly database: DatabaseProvider,
    @Inject(PUSH_SENDER) private readonly push: PushSender,
    @Inject(REALTIME_BUS) private readonly bus: RealtimeBus,
    private readonly messaging: MessagingService,
    private readonly social: SocialService,
    private readonly vehiclesService: VehiclesService,
  ) {}

  private get db(): Database {
    if (this.database === null) throw new Error("DATABASE_URL is not configured");
    return this.database.db;
  }

  // -------------------------------------------------------------------------------------------
  // Event handling
  // -------------------------------------------------------------------------------------------

  /** Handles one outbox event inside its transaction; returns the side effects to run after commit. */
  async handle(tx: Executor, event: OutboxEvent): Promise<Effect[]> {
    const p = event.payload;
    switch (event.eventType) {
      case "MessageSent":
        return this.messageSent(tx, p);
      case "FriendRequestSent": {
        const sender = str(p["senderId"]);
        const recipient = str(p["recipientId"]);
        if (sender === null || recipient === null) return [];
        if (await this.social.isBlockedEitherWay(tx, sender, recipient)) return [];
        const name = await this.name(tx, sender);
        return this.notify(tx, event, [recipient], "community", {
          kind: "friend_request",
          title: "New friend request",
          body: `${name} wants to be your friend.`,
          data: { requestId: str(p["requestId"]) ?? "", userId: sender },
        });
      }
      case "FriendRequestAccepted": {
        const sender = str(p["senderId"]);
        const recipient = str(p["recipientId"]);
        if (sender === null || recipient === null) return [];
        const name = await this.name(tx, recipient);
        return this.notify(tx, event, [sender], "community", {
          kind: "friend_accepted",
          title: "Friend request accepted",
          body: `${name} accepted your friend request.`,
          data: { userId: recipient },
        });
      }
      case "GroupJoinRequested": {
        const groupId = str(p["groupId"]);
        const userId = str(p["userId"]);
        if (groupId === null || userId === null) return [];
        const managers = await tx
          .select({ id: communityGroupMembers.userId })
          .from(communityGroupMembers)
          .where(
            and(
              eq(communityGroupMembers.groupId, groupId),
              eq(communityGroupMembers.status, "active"),
              inArray(communityGroupMembers.role, ["owner", "moderator"]),
            ),
          );
        const [group] = await tx
          .select({ name: communityGroups.name })
          .from(communityGroups)
          .where(eq(communityGroups.id, groupId));
        return this.notify(
          tx,
          event,
          managers.map((m) => m.id),
          "community",
          {
            kind: "group_join_request",
            title: "New join request",
            body: `${await this.name(tx, userId)} asked to join ${group?.name ?? "your group"}.`,
            data: { groupId, userId },
          },
        );
      }
      case "GroupMemberApproved": {
        const groupId = str(p["groupId"]);
        const userId = str(p["userId"]);
        if (groupId === null || userId === null) return [];
        const [group] = await tx
          .select({ name: communityGroups.name })
          .from(communityGroups)
          .where(eq(communityGroups.id, groupId));
        return this.notify(tx, event, [userId], "community", {
          kind: "group_approved",
          title: "You're in",
          body: `You joined ${group?.name ?? "the group"}.`,
          data: { groupId },
        });
      }
      case "ArticleCommentCreated": {
        const commentId = str(p["commentId"]);
        const authorId = str(p["articleAuthorUserId"]);
        const articleId = str(p["articleId"]);
        if (commentId === null || authorId === null || articleId === null) return [];
        const [comment] = await tx
          .select({ by: articleComments.authorUserId })
          .from(articleComments)
          .where(eq(articleComments.id, commentId));
        if (!comment || comment.by === authorId) return [];
        if (await this.social.isBlockedEitherWay(tx, comment.by, authorId)) return [];
        const [article] = await tx
          .select({ title: articles.title })
          .from(articles)
          .where(eq(articles.id, articleId));
        return this.notify(tx, event, [authorId], "community", {
          kind: "article_comment",
          title: "New comment",
          body: `${await this.name(tx, comment.by)} commented on "${article?.title ?? "your article"}".`,
          data: { articleId, commentId },
        });
      }
      case "ArticleModerated":
      case "ArticleCommentModerated":
      case "GroupModerated":
      case "MessageModerated":
      case "JobModerated":
        return this.moderated(tx, event);
      case "MemberSanctioned": {
        const [s] = await tx
          .select()
          .from(memberSanctions)
          .where(eq(memberSanctions.id, event.aggregateId));
        if (!s) return [];
        const until = s.endsAt ? ` until ${s.endsAt.toISOString().slice(0, 10)}` : "";
        return this.notify(tx, event, [s.userId], "community", {
          kind: "account_sanctioned",
          title: s.kind === "warning" ? "Warning from FleetTrust" : "Account suspended",
          body:
            s.kind === "warning"
              ? `FleetTrust moderators sent you a warning: ${s.reason} You can appeal within 30 days.`
              : `Your account is suspended${until}: ${s.reason} You can still sign in to appeal.`,
          data: { sanctionId: s.id },
        });
      }
      case "PowerUserRevoked":
        return this.notify(tx, event, [event.aggregateId], "community", {
          kind: "power_user",
          title: "Power User status removed",
          body: `Your Power User status was removed: ${str(p["reason"]) ?? "moderation decision"}. You can appeal within 30 days.`,
          data: {},
        });
      case "AppealDecided": {
        const userId = str(p["userId"]);
        if (userId === null) return [];
        const overturned = p["outcome"] === "overturned";
        return this.notify(tx, event, [userId], "community", {
          kind: "appeal_decided",
          title: overturned ? "Appeal accepted" : "Appeal decided",
          body: overturned
            ? "Your appeal was accepted and the decision was reversed."
            : "Your appeal was reviewed and the decision stands.",
          data: { appealId: event.aggregateId },
        });
      }
      case "JobApplicationReceived":
      case "JobApplicationUpdated":
        return this.jobApplicationChanged(tx, event);
      case "ServiceRequestSent":
      case "ServiceRequestQuoteAccepted": {
        const orgId = str(p["organizationId"]);
        if (orgId === null) return [];
        const users = await this.providerUsers(tx, event.aggregateId, orgId);
        const sent = event.eventType === "ServiceRequestSent";
        return this.notify(tx, event, users, "requests", {
          kind: sent ? "service_request" : "quote_accepted",
          title: sent ? "New service request" : "Quote accepted",
          body: sent
            ? "A customer sent your business a service request."
            : "A customer accepted your quote. Payment is arranged directly with them.",
          data: { requestId: event.aggregateId },
        });
      }
      case "ServiceRequestQuoteSubmitted":
      case "ServiceRequestQuoteRevised":
      case "ServiceRequestProviderCancelled": {
        const orgId = str(p["organizationId"]);
        const users = await this.requesterUsers(tx, event.aggregateId);
        const [org] =
          orgId === null
            ? []
            : await tx
                .select({ name: organizations.name })
                .from(organizations)
                .where(eq(organizations.id, orgId));
        const provider = org?.name ?? "A provider";
        const cancelled = event.eventType === "ServiceRequestProviderCancelled";
        return this.notify(tx, event, users, "requests", {
          kind: cancelled ? "provider_cancelled" : "quote_received",
          title: cancelled ? "Provider cancelled" : "New quote",
          body: cancelled
            ? `${provider} cancelled. Your request is open again for other quotes.`
            : `${provider} sent you a quote.`,
          data: { requestId: event.aggregateId },
        });
      }
      case "MaintenanceDue":
      case "VehicleDocumentExpiring": {
        const vehicleId = str(p["vehicleId"]);
        if (vehicleId === null) return [];
        const [vehicle] = await tx.select().from(vehicles).where(eq(vehicles.id, vehicleId));
        if (vehicle?.status !== "active") return [];
        const name =
          vehicle.nickname ??
          vehicle.registration ??
          ([vehicle.make, vehicle.model].filter(Boolean).join(" ") || "your vehicle");
        const audience = await this.vehiclesService.audience(tx, vehicle);
        const title = str(p["title"]) ?? "Maintenance";
        if (event.eventType === "MaintenanceDue") {
          const overdue = p["status"] === "overdue";
          return this.notify(tx, event, audience, "requests", {
            kind: "maintenance_due",
            title: overdue ? "Maintenance overdue" : "Maintenance due soon",
            body: `${title} for ${name} is ${overdue ? "overdue" : "due soon"}.`,
            data: { vehicleId, scheduleId: str(p["scheduleId"]) ?? "" },
          });
        }
        return this.notify(tx, event, audience, "requests", {
          kind: "document_expiring",
          title: "Document expiring",
          body: `${title} for ${name} expires on ${str(p["expiresOn"]) ?? "soon"}.`,
          data: { vehicleId, documentId: str(p["documentId"]) ?? "" },
        });
      }
      case "AppointmentBooked":
      case "AppointmentRescheduled":
      case "AppointmentCancelled":
      case "AppointmentAssigned":
        return this.appointmentChanged(tx, event);
      case "ServiceRequestReferralProposed":
      case "ServiceRequestReferralConsented":
      case "ServiceRequestReferralDeclined":
        return this.referralChanged(tx, event);
      case "PartInquiryCreated":
      case "PartInquiryAnswered":
        return this.partInquiryChanged(tx, event);
      default:
        return [];
    }
  }

  /**
   * Job applications (ADR-0029): the employer's members with `jobs.manage` hear about a new
   * application; the applicant hears when its status changes.
   */
  private async jobApplicationChanged(tx: Executor, event: OutboxEvent): Promise<Effect[]> {
    const [row] = await tx
      .select({ application: jobApplications, title: jobs.title, orgName: organizations.name })
      .from(jobApplications)
      .innerJoin(jobs, eq(jobs.id, jobApplications.jobId))
      .innerJoin(organizations, eq(organizations.id, jobApplications.organizationId))
      .where(eq(jobApplications.id, event.aggregateId));
    if (!row) return [];
    const { application } = row;
    const data = { applicationId: application.id, jobId: application.jobId };
    if (event.eventType === "JobApplicationReceived") {
      const members = await tx
        .select({ userId: memberships.userId, role: memberships.role })
        .from(memberships)
        .where(eq(memberships.organizationId, application.organizationId));
      const recipients = members
        .filter((m) => hasPermission(m.role as Role, "jobs.manage"))
        .map((m) => m.userId);
      return this.notify(tx, event, recipients, "requests", {
        kind: "job_application",
        title: "New job application",
        body: `Someone applied for "${row.title}".`,
        data,
      });
    }
    const text: Record<string, string> = {
      shortlisted: "shortlisted you",
      rejected: "decided not to go ahead with your application",
      hired: "marked you as hired",
      submitted: "moved your application back to review",
    };
    return this.notify(tx, event, [application.applicantUserId], "requests", {
      kind: "job_application_update",
      title: "Application update",
      body: `${row.orgName} ${text[application.status] ?? "updated your application"} for "${row.title}".`,
      data,
    });
  }

  /** Display name of a provider: its published trading name, or the organization name. */
  private async providerName(tx: Executor, organizationId: string): Promise<string> {
    const [row] = await tx
      .select({ name: organizations.name, snapshot: providerProfiles.publishedSnapshot })
      .from(organizations)
      .leftJoin(providerProfiles, eq(providerProfiles.organizationId, organizations.id))
      .where(eq(organizations.id, organizationId));
    return (
      (row?.snapshot as { tradingName?: string } | null)?.tradingName ?? row?.name ?? "A provider"
    );
  }

  /**
   * Referrals (ADR-0028): the customer hears about a suggestion (nothing is shared yet); the
   * referring provider hears whether the customer agreed. The receiver is told through the
   * normal "new service request" notification once the customer consents.
   */
  private async referralChanged(tx: Executor, event: OutboxEvent): Promise<Effect[]> {
    const referralId = str(event.payload["referralId"]);
    if (referralId === null) return [];
    const [referral] = await tx
      .select()
      .from(providerReferrals)
      .where(eq(providerReferrals.id, referralId));
    if (!referral) return [];
    const from = await this.providerName(tx, referral.fromOrganizationId);
    const to = await this.providerName(tx, referral.toOrganizationId);
    const data = { requestId: referral.requestId, referralId };
    if (event.eventType === "ServiceRequestReferralProposed") {
      const users = await this.requesterUsers(tx, referral.requestId);
      return this.notify(tx, event, users, "requests", {
        kind: "referral_proposed",
        title: "A provider suggests another provider",
        body: `${from} suggests ${to} for your request. Nothing is shared with them unless you agree.`,
        data,
      });
    }
    const consented = event.eventType === "ServiceRequestReferralConsented";
    const users = await this.providerUsers(tx, referral.requestId, referral.fromOrganizationId);
    return this.notify(tx, event, users, "requests", {
      kind: "referral_decided",
      title: consented ? "Referral accepted" : "Referral declined",
      body: consented
        ? `The customer agreed to send their request to ${to}.`
        : `The customer declined your suggestion of ${to}.`,
      data,
    });
  }

  /**
   * Parts availability inquiries (ADR-0028): the provider's members who answer inquiries at the
   * part's branch hear about a new question; the asker hears about the answer.
   */
  private async partInquiryChanged(tx: Executor, event: OutboxEvent): Promise<Effect[]> {
    const [inquiry] = await tx
      .select()
      .from(partInquiries)
      .where(eq(partInquiries.id, event.aggregateId));
    if (!inquiry) return [];
    const data = { inquiryId: inquiry.id, partId: inquiry.partId ?? "" };
    if (event.eventType === "PartInquiryCreated") {
      const rows = await tx
        .select({
          userId: memberships.userId,
          role: memberships.role,
          branchId: memberships.branchId,
        })
        .from(memberships)
        .where(eq(memberships.organizationId, inquiry.organizationId));
      const users = rows
        .filter(
          (m) =>
            hasPermission(m.role as Role, "requests.respond") &&
            (m.branchId === null || m.branchId === inquiry.branchId),
        )
        .map((m) => m.userId);
      return this.notify(tx, event, users, "requests", {
        kind: "part_inquiry",
        title: "Parts availability question",
        body: `A customer asked whether you have ${inquiry.partName} (quantity ${String(inquiry.quantity)}).`,
        data,
      });
    }
    const provider = await this.providerName(tx, inquiry.organizationId);
    const answer =
      inquiry.availability === "available"
        ? "it's available"
        : inquiry.availability === "can_order"
          ? "they can order it"
          : "it's not available";
    return this.notify(tx, event, [inquiry.createdBy], "requests", {
      kind: "part_inquiry_answered",
      title: "Parts question answered",
      body: `${provider} answered about ${inquiry.partName}: ${answer}.`,
      data,
    });
  }

  /**
   * Appointment updates (ADR-0027): the customer who raised the linked request hears about
   * bookings, new times and cancellations; the assigned staff member hears about new work
   * (unless they made the change themselves).
   */
  private async appointmentChanged(tx: Executor, event: OutboxEvent): Promise<Effect[]> {
    const p = event.payload;
    const appointmentId = str(p["appointmentId"]);
    if (appointmentId === null) return [];
    const [row] = await tx
      .select({
        appointment: appointments,
        branchName: branches.name,
        branchTimeZone: branches.timeZone,
        orgTimeZone: organizations.timezone,
        providerName: organizations.name,
      })
      .from(appointments)
      .innerJoin(branches, eq(branches.id, appointments.branchId))
      .innerJoin(organizations, eq(organizations.id, appointments.organizationId))
      .where(eq(appointments.id, appointmentId));
    if (!row) return [];
    const a = row.appointment;
    const when = localStamp(a.startsAt, row.branchTimeZone ?? row.orgTimeZone).replace("T", " at ");
    const effects: Effect[] = [];
    const actor = str(p["actorUserId"]);

    if (a.recipientId !== null && event.eventType !== "AppointmentAssigned") {
      const [request] = await tx
        .select({ createdBy: serviceRequests.createdBy, id: serviceRequests.id })
        .from(serviceRequestRecipients)
        .innerJoin(serviceRequests, eq(serviceRequests.id, serviceRequestRecipients.requestId))
        .where(eq(serviceRequestRecipients.id, a.recipientId));
      if (request) {
        const data = { appointmentId: a.id, requestId: request.id };
        const content =
          event.eventType === "AppointmentBooked"
            ? {
                kind: "appointment_booked" as const,
                title: "Appointment booked",
                body: `${row.providerName} booked ${a.title} on ${when} (${row.branchName}).`,
              }
            : event.eventType === "AppointmentRescheduled"
              ? {
                  kind: "appointment_changed" as const,
                  title: "Appointment moved",
                  body: `${row.providerName} moved ${a.title} to ${when}.`,
                }
              : {
                  kind: "appointment_changed" as const,
                  title: "Appointment cancelled",
                  body: `${row.providerName} cancelled ${a.title} on ${when}.`,
                };
        effects.push(
          ...(await this.notify(tx, event, [request.createdBy], "requests", { ...content, data })),
        );
      }
    }
    const staffNews =
      event.eventType === "AppointmentBooked" || event.eventType === "AppointmentAssigned";
    if (staffNews && a.status === "booked" && a.staffUserId !== actor) {
      effects.push(
        ...(await this.notify(tx, event, [a.staffUserId], "requests", {
          kind: "appointment_assigned",
          title: "New appointment",
          body: `${a.title} on ${when} (${row.branchName}).`,
          data: { appointmentId: a.id, organizationId: a.organizationId },
        })),
      );
    }
    return effects;
  }

  private async messageSent(tx: Executor, p: Record<string, unknown>): Promise<Effect[]> {
    const conversationId = str(p["conversationId"]);
    const messageId = str(p["messageId"]);
    const senderId = str(p["senderUserId"]);
    const seq = typeof p["seq"] === "number" ? p["seq"] : null;
    if (conversationId === null || messageId === null || senderId === null || seq === null)
      return [];
    const [conversation] = await tx
      .select()
      .from(conversations)
      .where(eq(conversations.id, conversationId));
    if (!conversation) return [];
    const raw = await this.messaging.raw(tx, messageId);
    if (raw?.status !== "visible") return [];
    const everyone = (await this.messaging.participantIds(tx, conversation)).filter(
      (id) => id !== senderId,
    );
    if (everyone.length === 0) return [];
    const blocked = await this.social.blockedIds(tx, senderId);
    const recipients = everyone.filter((id) => !blocked.has(id));
    const states = await tx
      .select({ userId: conversationStates.userId, muted: conversationStates.muted })
      .from(conversationStates)
      .where(
        and(
          eq(conversationStates.conversationId, conversationId),
          inArray(conversationStates.userId, recipients),
        ),
      );
    const muted = new Set(states.filter((s) => s.muted).map((s) => s.userId));
    let title = raw.senderName;
    if (conversation.kind === "group" && conversation.groupId !== null) {
      const [group] = await tx
        .select({ name: communityGroups.name })
        .from(communityGroups)
        .where(eq(communityGroups.id, conversation.groupId));
      title = `${raw.senderName} · ${group?.name ?? "Group"}`;
    }
    const effects: Effect[] = recipients.map(
      (id) => () => this.bus.publish(`user:${id}`, { type: "inbox", conversationId, lastSeq: seq }),
    );
    const pushTo = recipients.filter((id) => !muted.has(id));
    effects.push(() =>
      this.pushTo(pushTo, "messages", (prefs) => ({
        title,
        body:
          prefs.pushPreviews && raw.body !== ""
            ? raw.body.length > 120
              ? `${raw.body.slice(0, 117)}…`
              : raw.body
            : raw.attachments.length > 0
              ? "Sent an attachment"
              : "New message",
        data: { type: "message", conversationId, seq: String(seq) },
      })),
    );
    return effects;
  }

  private async moderated(tx: Executor, event: OutboxEvent): Promise<Effect[]> {
    const action = str(event.payload["action"]);
    // Authors hear about decisions that change what others see.
    if (action === null || action === "dismiss_reports") return [];
    const [latest] = await tx
      .select()
      .from(moderationActions)
      .where(eq(moderationActions.targetId, event.aggregateId))
      .orderBy(desc(moderationActions.createdAt))
      .limit(1);
    let authorId = str(event.payload["authorUserId"]);
    let what = "Your content";
    const data: Record<string, string> = {
      targetType: event.aggregateType,
      targetId: event.aggregateId,
    };
    if (event.aggregateType === "article") {
      const [a] = await tx
        .select({ by: articles.authorUserId, title: articles.title })
        .from(articles)
        .where(eq(articles.id, event.aggregateId));
      authorId ??= a?.by ?? null;
      what = a ? `Your article "${a.title}"` : "Your article";
    } else if (event.aggregateType === "article_comment") {
      const [c] = await tx
        .select({ by: articleComments.authorUserId })
        .from(articleComments)
        .where(eq(articleComments.id, event.aggregateId));
      authorId ??= c?.by ?? null;
      what = "Your comment";
    } else if (event.aggregateType === "group") {
      const [g] = await tx
        .select({ by: communityGroups.createdBy, name: communityGroups.name })
        .from(communityGroups)
        .where(eq(communityGroups.id, event.aggregateId));
      authorId ??= g?.by ?? null;
      what = g ? `Your group "${g.name}"` : "Your group";
    } else if (event.aggregateType === "job") {
      const [j] = await tx
        .select({ by: jobs.createdBy, title: jobs.title })
        .from(jobs)
        .where(eq(jobs.id, event.aggregateId));
      authorId ??= j?.by ?? null;
      what = j ? `Your job listing "${j.title}"` : "Your job listing";
    } else if (event.aggregateType === "message") {
      if (action !== "hide" && action !== "auto_flag") return [];
      const raw = await this.messaging.raw(tx, event.aggregateId);
      authorId ??= raw?.senderUserId ?? null;
      what = "Your message";
      if (raw) data["conversationId"] = raw.conversationId;
    }
    if (authorId === null) return [];
    const outcome: Record<string, string> = {
      approve: "was approved and is now public",
      reject: "was sent back to you",
      hide: "was hidden by FleetTrust moderators",
      restore: "was restored",
      auto_flag: "is hidden while moderators look at reports about it",
      appeal_overturned: "was restored after your appeal",
    };
    const reason = latest?.reason ? ` Reason: ${latest.reason}` : "";
    return this.notify(tx, event, [authorId], "community", {
      kind: "content_moderated",
      title: "Moderation update",
      body: `${what} ${outcome[action] ?? "was reviewed"}.${reason}`,
      data,
    });
  }

  // -------------------------------------------------------------------------------------------
  // Recipients
  // -------------------------------------------------------------------------------------------

  /** Provider members who may respond to this request (branch scope of their recipient row). */
  private async providerUsers(
    tx: Executor,
    requestId: string,
    organizationId: string,
  ): Promise<string[]> {
    const [recipient] = await tx
      .select({ branchId: serviceRequestRecipients.branchId })
      .from(serviceRequestRecipients)
      .where(
        and(
          eq(serviceRequestRecipients.requestId, requestId),
          eq(serviceRequestRecipients.organizationId, organizationId),
        ),
      );
    if (!recipient) return [];
    const rows = await tx
      .select({
        userId: memberships.userId,
        role: memberships.role,
        branchId: memberships.branchId,
      })
      .from(memberships)
      .where(eq(memberships.organizationId, organizationId));
    return rows
      .filter(
        (m) =>
          hasPermission(m.role as Role, "requests.respond") &&
          (m.branchId === null || m.branchId === recipient.branchId),
      )
      .map((m) => m.userId);
  }

  /** The requester: the individual, or the fleet member who raised it and managers in scope. */
  private async requesterUsers(tx: Executor, requestId: string): Promise<string[]> {
    const [request] = await tx
      .select()
      .from(serviceRequests)
      .where(eq(serviceRequests.id, requestId));
    if (!request) return [];
    if (request.requesterUserId !== null) return [request.requesterUserId];
    if (request.requesterOrganizationId === null) return [];
    const rows = await tx
      .select({
        userId: memberships.userId,
        role: memberships.role,
        branchId: memberships.branchId,
      })
      .from(memberships)
      .where(eq(memberships.organizationId, request.requesterOrganizationId));
    const ids = new Set([request.createdBy]);
    for (const m of rows) {
      if (
        hasPermission(m.role as Role, "requests.manage") &&
        (m.branchId === null || m.branchId === request.fleetBranchId)
      )
        ids.add(m.userId);
    }
    return [...ids];
  }

  private async name(tx: Executor, userId: string): Promise<string> {
    const [u] = await tx
      .select({ name: users.displayName })
      .from(users)
      .where(eq(users.id, userId));
    return u?.name ?? FALLBACK_NAME;
  }

  // -------------------------------------------------------------------------------------------
  // Delivery
  // -------------------------------------------------------------------------------------------

  /** Writes inbox rows (once per event and user) and returns realtime and push effects. */
  private async notify(
    tx: Executor,
    event: OutboxEvent,
    userIds: readonly string[],
    category: Category,
    content: { kind: Kind; title: string; body: string; data: Record<string, string> },
  ): Promise<Effect[]> {
    const unique = [...new Set(userIds)];
    if (unique.length === 0) return [];
    const active = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(inArray(users.id, unique), eq(users.status, "active")));
    if (active.length === 0) return [];
    const rows = await tx
      .insert(notifications)
      .values(active.map((u) => ({ userId: u.id, sourceEventId: event.id, ...content })))
      .onConflictDoNothing()
      .returning();
    if (rows.length === 0) return [];
    return [
      ...rows.map(
        (row) => () =>
          this.bus.publish(`user:${row.userId}`, {
            type: "notification",
            notification: this.dto(row),
          }),
      ),
      () =>
        this.pushTo(
          rows.map((r) => r.userId),
          category,
          () => ({
            title: content.title,
            body: content.body,
            data: { type: content.kind, ...content.data },
          }),
        ),
    ];
  }

  /** Sends to every registered device of users who allow this category. Dead tokens are removed. */
  private async pushTo(
    userIds: readonly string[],
    category: Category,
    build: (prefs: MessagingPreferences) => PushMessage,
  ): Promise<void> {
    if (userIds.length === 0) return;
    const devices = await this.db
      .select({ userId: pushDevices.userId, fid: pushDevices.fid })
      .from(pushDevices)
      .where(inArray(pushDevices.userId, [...userIds]));
    const byUser = new Map<string, string[]>();
    for (const d of devices) byUser.set(d.userId, [...(byUser.get(d.userId) ?? []), d.fid]);
    for (const [userId, list] of byUser) {
      const prefs = await this.messaging.preferencesFor(userId);
      if (!prefs[PUSH_PREF[category]]) continue;
      try {
        const result = await this.push.send(list, build(prefs));
        if (result.invalid.length > 0) {
          await this.db.delete(pushDevices).where(inArray(pushDevices.fid, result.invalid));
        }
      } catch (error) {
        this.logger.warn(`push failed: ${(error as Error).message}`);
      }
    }
  }

  // -------------------------------------------------------------------------------------------
  // Inbox and devices
  // -------------------------------------------------------------------------------------------

  private dto(row: NotificationRow): NotificationDto {
    return {
      id: row.id,
      kind: row.kind as Kind,
      title: row.title,
      body: row.body,
      data: row.data,
      readAt: row.readAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async inbox(user: User): Promise<InboxDto> {
    const rows = await this.db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(50);
    const [unread] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
    const conversations = await this.messaging.unreadCounts(user);
    return {
      notifications: rows.map((r) => this.dto(r)),
      unreadNotifications: unread?.n ?? 0,
      unreadConversations: conversations.conversations,
      unreadMessages: conversations.messages,
    };
  }

  async markRead(user: User, id: string | null): Promise<void> {
    await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.userId, user.id),
          isNull(notifications.readAt),
          id === null ? undefined : eq(notifications.id, id),
        ),
      );
  }

  /** Registers an app installation; one registered by someone else moves to this user (new sign-in). */
  async registerDevice(
    user: User,
    fid: string,
    platform: "ios" | "android" | "web",
  ): Promise<void> {
    await this.db
      .insert(pushDevices)
      .values({ userId: user.id, fid, platform })
      .onConflictDoUpdate({
        target: pushDevices.fid,
        set: { userId: user.id, platform, lastSeenAt: new Date() },
      });
  }

  async unregisterDevice(user: User, fid: string): Promise<void> {
    await this.db
      .delete(pushDevices)
      .where(and(eq(pushDevices.userId, user.id), eq(pushDevices.fid, fid)));
  }
}

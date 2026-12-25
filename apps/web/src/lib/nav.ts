import { copy } from "@fleettrust/copy";
import type { MyOrganization, Permission, StaffRole } from "@fleettrust/types";

import type { IconName } from "@/components/icon";

import { adminSections } from "./admin";

export interface NavItem {
  href: string;
  label: string;
  /** Emergency entry: styled with the danger colour and always listed first. */
  emergency?: boolean;
  /** Listed in the footer only, to keep the header short. */
  footerOnly?: boolean;
  /** Line icon shown before the label in the signed-in sidebar. */
  icon?: IconName;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

const can = (org: MyOrganization, permission: Permission) => org.permissions.includes(permission);

/** Public site navigation. */
export const PUBLIC_NAV: readonly NavItem[] = [
  {
    href: "/emergency",
    get label() {
      return copy.web.nav.emergencyHelp;
    },
    emergency: true,
  },
  {
    href: "/search",
    get label() {
      return copy.web.nav.findServices;
    },
  },
  {
    href: "/how-it-works",
    get label() {
      return copy.web.nav.howItWorks;
    },
  },
  {
    href: "/articles",
    get label() {
      return copy.web.nav.knowledgeHub;
    },
  },
  {
    href: "/for-providers",
    get label() {
      return copy.web.nav.forProviders;
    },
  },
  {
    href: "/jobs",
    get label() {
      return copy.web.nav.jobs;
    },
    footerOnly: true,
  },
];

const ADMIN_ICONS: Record<string, IconName> = {
  "/app/admin": "home",
  "/app/admin/verification": "shield",
  "/app/admin/billing": "file",
  "/app/admin/moderation": "flag",
  "/app/admin/support": "inbox",
  "/app/admin/staff": "users",
  "/app/admin/features": "sliders",
  "/app/admin/taxonomy": "tools",
  "/app/admin/audit": "clock",
  "/app/admin/security": "check",
};

/**
 * Signed-in navigation. Items follow the person's memberships and permissions, so nobody is
 * shown a page that would only answer 403/404. The API still checks every request.
 */
export function appNavigation(
  organizations: readonly MyOrganization[],
  options: { isStaff: boolean; adminRoles?: readonly StaffRole[] | null },
): NavSection[] {
  const sections: NavSection[] = [
    {
      title: copy.web.nav.you,
      items: [
        { href: "/app/emergency", label: copy.web.nav.emergency, emergency: true, icon: "alert" },
        { href: "/app", label: copy.web.nav.dashboard, icon: "home" },
        { href: "/app/requests", label: copy.web.nav.requests, icon: "file" },
        { href: "/search", label: copy.web.shell.findServices, icon: "search" },
        { href: "/app/vehicles", label: copy.web.nav.vehicles, icon: "car" },
        { href: "/app/messages", label: copy.web.nav.messages, icon: "message" },
        { href: "/app/notifications", label: copy.web.nav.notifications, icon: "bell" },
        { href: "/app/community", label: copy.web.nav.community, icon: "users" },
        { href: "/app/account", label: copy.web.nav.account, icon: "user" },
      ],
    },
  ];

  for (const membership of organizations) {
    const org = membership.organization;
    const base = `/app/o/${org.id}`;
    const items: NavItem[] = [];
    if (org.kind === "provider") {
      items.push({ href: base, label: copy.web.nav.profileSetup, icon: "shield" });
      if (can(membership, "profile.manage")) {
        items.push({
          href: `${base}/profile`,
          label: copy.web.nav.businessProfile,
          icon: "building",
        });
      }
      if (can(membership, "hours.manage")) {
        items.push({ href: `${base}/branches`, label: copy.web.nav.branches, icon: "pin" });
      }
      if (can(membership, "catalog.manage")) {
        items.push({ href: `${base}/services`, label: copy.web.nav.services, icon: "wrench" });
      }
      if (can(membership, "requests.respond")) {
        items.push({ href: `${base}/inquiries`, label: copy.web.nav.inquiries, icon: "inbox" });
      }
    } else {
      items.push({ href: base, label: copy.web.nav.fleetDashboard, icon: "home" });
      if (can(membership, "vehicles.manage")) {
        items.push({ href: `${base}/vehicles`, label: copy.web.nav.fleetVehicles, icon: "car" });
      }
      items.push({ href: `${base}/incidents`, label: copy.web.nav.incidents, icon: "flag" });
      if (can(membership, "jobs.manage"))
        items.push({ href: `${base}/jobs`, label: copy.web.nav.fleetJobs, icon: "briefcase" });
    }
    if (can(membership, "members.read")) {
      items.push({ href: `${base}/members`, label: copy.web.nav.members, icon: "users" });
    }
    items.push({ href: `${base}/usage`, label: copy.web.nav.planUsage, icon: "chart" });
    sections.push({ title: org.name, items });
  }

  if (options.isStaff) {
    // Once the staff roles are known, each console section the person may open is listed;
    // until then (or if they can't load), one link to the console's overview.
    sections.push({
      title: copy.web.nav.staff,
      items: options.adminRoles
        ? adminSections(options.adminRoles).map((section) => ({
            href: section.href,
            label: section.label,
            icon: ADMIN_ICONS[section.href] ?? "sliders",
          }))
        : [{ href: "/app/admin", label: copy.web.nav.adminConsole, icon: "sliders" }],
    });
  }
  return sections;
}

/** The nav item to mark as the current page: the longest href that prefixes the path. */
export function currentHref(pathname: string, hrefs: readonly string[]): string | null {
  let best: string | null = null;
  for (const href of hrefs) {
    const matches = pathname === href || pathname.startsWith(`${href}/`);
    if (matches && (best === null || href.length > best.length)) best = href;
  }
  return best;
}

"use client";

import { copy, fill } from "@fleettrust/copy";
import { isNotFound } from "@fleettrust/sdk";
import { STAFF_ROLE_LABELS } from "@fleettrust/types";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { ErrorNotice, Loading } from "@/components/feedback";
import { PageHeader } from "@/components/layout";
import { canOpen, needsMfa, sectionFor } from "@/lib/admin";
import { AdminContext } from "@/lib/admin-context";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

import { cx, Disc } from "./admin-ui";

const t = copy.web.admin.layout;

/**
 * Admin console frame (Prompt 26). Shows only the sections the person's staff roles allow;
 * the API enforces the same rules. Until the sign-in used two-step verification, only the
 * setup page opens.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  const { api, user } = useSession();
  const pathname = usePathname();
  const me = useLoad(() => api.adminMe(), `admin-me-${user?.uid ?? ""}`);

  if (me.status === "loading") return <Loading />;
  if (me.status === "error") {
    return isNotFound(me.error) ? (
      <PageHeader title={t.notFoundTitle} description={t.notFoundBody} />
    ) : (
      <ErrorNotice error={me.error} onRetry={me.reload} />
    );
  }

  const section = sectionFor(pathname);
  const onSetup = pathname === "/app/admin/security";
  let content: ReactNode = children;
  if (needsMfa(me.data) && !onSetup) {
    content = (
      <>
        <PageHeader title={t.mfaTitle} />
        <section className={cx("settingsCard")} aria-label={t.mfaTitle}>
          <Disc extra="lock" size="large" tone="caution" />
          <div className={cx("settingsBody")}>
            <p>{t.mfaBody}</p>
            <p>
              <Link className="btn btn--primary" href="/app/admin/security">
                {t.mfaLink}
              </Link>
            </p>
          </div>
        </section>
      </>
    );
  } else if (section && !canOpen(section, me.data.roles)) {
    content = <PageHeader title={t.notFoundTitle} description={t.notFoundBody} />;
  }

  // The console's sections are listed in the sidebar (see lib/nav.ts).
  return (
    <AdminContext value={me.data}>
      {content}
      <p className="small muted admin-signed-in">
        {fill(t.signedInAs, {
          email: me.data.email ?? t.staff,
          roles: me.data.roles.map((role) => STAFF_ROLE_LABELS[role]).join(", "),
        })}
      </p>
    </AdminContext>
  );
}

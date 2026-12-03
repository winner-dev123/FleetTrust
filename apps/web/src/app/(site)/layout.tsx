import { type ReactNode, ViewTransition } from "react";

import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { SiteNotice } from "@/components/site-notice";

/** Public pages: header, main landmark (skip-link target) and footer. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <SiteNotice />
      <main id="main" tabIndex={-1} className="site-main">
        {/* Crossfades the page content on navigation (native View Transitions, no library). */}
        <ViewTransition>{children}</ViewTransition>
      </main>
      <SiteFooter />
    </>
  );
}

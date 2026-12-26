import Image from "next/image";
import type { ReactNode } from "react";

import { Brand } from "@/components/site-chrome";
import { PHOTOS } from "@/lib/photos";

import stylesModule from "./auth-card.module.css";
import { moduleClasses } from "./module-classes";

const styles = moduleClasses(stylesModule);

/**
 * The centred card on a soft, blurred photo used by sign-in, finishing sign-in and accepting an
 * invitation (sign-in and invitation mockups): the logo on top, then the page's own content.
 */
export function AuthCard({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className={styles("page")}>
      <div className={styles("backdrop")} aria-hidden="true">
        <Image src={PHOTOS.signupBackground} alt="" fill sizes="100vw" priority />
      </div>
      <div className={wide ? `${styles("card")} ${styles("wide")}` : styles("card")}>
        <div className={styles("logo")}>
          <Brand />
        </div>
        {children}
      </div>
    </div>
  );
}

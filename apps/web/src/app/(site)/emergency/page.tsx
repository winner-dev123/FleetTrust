import { copy } from "@fleettrust/copy";
import { DEFAULT_EMERGENCY_GUIDANCE, EMERGENCY_DISCLAIMER, localizeFixed } from "@fleettrust/types";
import type { Metadata } from "next";
import Image from "next/image";

import { ButtonLink } from "@/components/button";
import { Icon, type IconName } from "@/components/icon";
import { PHOTOS } from "@/lib/photos";
import { serverLocale } from "@/lib/locale-server";

import uiModule from "../public.module.css";
import { SiteIcon } from "../site-icons";
import stylesModule from "./emergency.module.css";
import { moduleClasses } from "../module-classes";

const ui = moduleClasses(uiModule);
const styles = moduleClasses(stylesModule);

export async function generateMetadata(): Promise<Metadata> {
  await serverLocale();
  return {
    title: copy.web.emergency.title,
    description: copy.web.emergency.description,
  };
}

/** "While you wait": one row per step. Text is read lazily so it follows the request locale. */
const SAFETY_STEPS: readonly (readonly [IconName, () => string])[] = [
  ["car", () => copy.web.emergency.waitTraffic],
  ["alert", () => copy.web.emergency.waitHazards],
  ["pin", () => copy.web.emergency.waitPhone],
  ["shield", () => copy.web.emergency.waitPayment],
];

/**
 * Public emergency page, after the emergency mockups: a serif title over a misty road, then
 * stacked cards. Calling the local emergency number comes first and stands out; FleetTrust
 * alerts come second. Static on purpose: it must load even when the API is down. Wording never
 * implies that help is certain (SRS J3, ADR-0010; checked by a test).
 */
export default async function EmergencyPage() {
  await serverLocale();
  const t = copy.web.emergency;
  return (
    <div className={styles("page")}>
      <div className={styles("backdrop")} aria-hidden="true">
        <Image className={ui("photo")} src={PHOTOS.safePullout} alt="" fill sizes="50vw" />
      </div>
      <div className={`${ui("wrap")} ${styles("inner")}`}>
        <header className={styles("header")}>
          <p className={ui("eyebrow")}>
            <Icon name="shield" size={16} /> {copy.web.nav.emergencyHelp}
          </p>
          <h1 className={styles("title")}>{t.title}</h1>
          <p className={styles("lede")}>{t.description}</p>
        </header>

        <section
          className={`${styles("card")} ${styles("danger")}`}
          aria-labelledby="danger-heading"
        >
          <span className={styles("callDisc")} aria-hidden="true">
            <SiteIcon name="phone" size={34} />
          </span>
          <div className={styles("cardText")}>
            <h2 id="danger-heading">{t.dangerTitle}</h2>
            <p className={styles("first")}>
              <strong>{DEFAULT_EMERGENCY_GUIDANCE}</strong> {t.doThisFirst}
            </p>
            <p>{localizeFixed(EMERGENCY_DISCLAIMER)}</p>
          </div>
        </section>

        <section className={`${styles("card")} ${styles("alert")}`} aria-labelledby="alert-heading">
          <span className={styles("bellDisc")} aria-hidden="true">
            <Icon name="bell" size={30} />
          </span>
          <div className={styles("cardText")}>
            <h2 id="alert-heading">{t.alertTitle}</h2>
            <p>{t.alertBody}</p>
            <p className={styles("never")}>
              <Icon name="check" size={18} /> {t.neverLimited}
            </p>
          </div>
          <div className={styles("cardActions")}>
            <ButtonLink variant="danger" large href="/app/emergency">
              {t.openAlerts} <Icon name="next" size={18} />
            </ButtonLink>
            <ButtonLink variant="secondary" href="/search?category=towing">
              <Icon name="tow" size={18} /> {t.findTowing}
            </ButtonLink>
            <p className={styles("small")}>{t.signInNote}</p>
          </div>
        </section>

        <section className={`${styles("card")} ${styles("wait")}`} aria-labelledby="safety-heading">
          <div className={styles("waitHead")}>
            <span className={styles("waitIcon")} aria-hidden="true">
              <Icon name="users" size={28} />
            </span>
            <h2 id="safety-heading">{t.waitTitle}</h2>
          </div>
          <ol className={styles("waitList")}>
            {SAFETY_STEPS.map(([icon, text], index) => (
              <li key={icon}>
                <span className={styles("waitDisc")} aria-hidden="true">
                  <Icon name={icon} size={20} />
                </span>
                <span className={styles("waitNumber")} aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <p>{text()}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

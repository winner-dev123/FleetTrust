import { copy } from "@fleettrust/copy";
import type { Metadata } from "next";
import Image from "next/image";

import { ButtonLink } from "@/components/button";
import { Icon, type IconName } from "@/components/icon";
import { PHOTOS } from "@/lib/photos";
import { serverLocale } from "@/lib/locale-server";

import workshopPhoto from "../../../../public/images/photo-workshop.webp";
import uiModule from "../public.module.css";
import stylesModule from "./for-providers.module.css";
import { moduleClasses } from "../module-classes";

const ui = moduleClasses(uiModule);
const styles = moduleClasses(stylesModule);

const t = copy.web.forProviders;

export async function generateMetadata(): Promise<Metadata> {
  await serverLocale();
  return { title: t.title, description: t.description };
}

/**
 * For providers, after the website mockup: a headline with an accent line beside a workshop
 * photo, a "verified provider" card that lists what verification covers (no invented figures),
 * a row of what the workspace holds and a closing call to action. Sign-up goes through sign-in
 * and onboarding, where the business is created.
 */
export default async function ForProvidersPage() {
  await serverLocale();
  const ticks: readonly [IconName, string, string][] = [
    ["shield", t.benefitEvidenceTitle, t.benefitEvidenceBody],
    ["message", t.benefitAdminTitle, t.benefitAdminBody],
  ];
  const workspace: readonly [IconName, string, string][] = [
    ["inbox", t.workspaceRequests, t.workspaceRequestsBody],
    ["tools", t.workspaceServices, t.workspaceServicesBody],
    ["clock", t.workspaceBranches, t.workspaceBranchesBody],
    ["users", t.workspaceTeam, t.workspaceTeamBody],
  ];
  const covered = [
    copy.web.howItWorks.evidenceBusiness,
    copy.web.howItWorks.evidenceLocation,
    t.cardNotForSale,
  ];

  return (
    <div className={styles("page")}>
      <section className={styles("hero")} aria-labelledby="providers-title">
        <div className={styles("heroPhoto")} aria-hidden="true">
          <Image
            className={ui("photo")}
            src={workshopPhoto}
            alt=""
            fill
            priority
            sizes="(max-width: 900px) 100vw, 60vw"
          />
        </div>
        <div className={`${ui("wrap")} ${styles("heroGrid")}`}>
          <div className={styles("heroCopy")}>
            <p className={ui("eyebrow")}>{t.kicker}</p>
            <h1 id="providers-title" className={ui("display")}>
              <span>{t.heroTitle}</span>
              <span className={ui("accent")}>{t.heroAccent}</span>
            </h1>
            <p className={ui("lede")}>{t.heroIntro}</p>
            <ul className={styles("ticks")}>
              {ticks.map(([icon, title, body]) => (
                <li key={title}>
                  <span className={ui("disc")}>
                    <Icon name={icon} size={24} />
                  </span>
                  <span>
                    <strong>{title}</strong>
                    <small>{body}</small>
                  </span>
                </li>
              ))}
            </ul>
            <ButtonLink large href="/sign-in">
              {copy.web.home.createAccount} <Icon name="arrow" size={18} />
            </ButtonLink>
            <p className={styles("note")}>
              <Icon name="shield" size={18} />
              {t.joinIntro}
            </p>
          </div>

          <section
            className={`${ui("card")} ${styles("verified")}`}
            aria-labelledby="verified-title"
          >
            <div className={styles("verifiedHead")}>
              <span className={styles("verifiedMark")} aria-hidden="true">
                <Icon name="check" size={34} />
              </span>
              <div>
                <h2 id="verified-title">{copy.web.provider.evidenceChecked}</h2>
                <p>{copy.web.howItWorks.evidenceCardTitle}</p>
              </div>
            </div>
            <ul className={styles("covered")}>
              {covered.map((item) => (
                <li key={item}>
                  <Icon name="shield" size={20} />
                  {item}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </section>

      <section className={`${ui("wrap")} ${styles("advantage")}`} aria-labelledby="benefits-title">
        <p className={`${ui("eyebrow")} ${styles("center")}`}>{t.benefitsKicker}</p>
        <h2 id="benefits-title" className={styles("advantageTitle")}>
          {t.benefitsTitle}
        </h2>
        <ul className={styles("advantageRow")}>
          {workspace.map(([icon, title, body]) => (
            <li key={title}>
              <span className={styles("advantageIcon")} aria-hidden="true">
                <Icon name={icon} size={40} />
              </span>
              <span>
                <strong>{title}</strong>
                <small>{body}</small>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles("band")} aria-labelledby="join-title">
        <div className={styles("bandPhoto")}>
          <Image
            className={ui("photo")}
            src={PHOTOS.workshopOwner}
            alt={t.portraitAlt}
            fill
            sizes="(max-width: 900px) 100vw, 50vw"
          />
        </div>
        <div className={`${ui("wrap")} ${styles("bandInner")}`}>
          <div className={styles("bandCopy")}>
            <p className={ui("eyebrow")}>{t.joinKicker}</p>
            <h2 id="join-title">{t.joinTitle}</h2>
            <ol className={styles("steps")}>
              <li>{t.joinStep1}</li>
              <li>{t.joinStep2}</li>
              <li>{t.joinStep3}</li>
            </ol>
            <ButtonLink large href="/sign-in">
              {copy.web.home.createAccount} <Icon name="arrow" size={18} />
            </ButtonLink>
            <p className={styles("note")}>
              <Icon name="check" size={18} />
              {t.plansNote}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

import { copy } from "@fleettrust/copy";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { ButtonLink } from "@/components/button";
import { Icon, type IconName } from "@/components/icon";
import { serverLocale } from "@/lib/locale-server";

import mechanicImage from "../../../../public/images/fleettrust-mechanic.webp";
import uiModule from "../public.module.css";
import stylesModule from "./how-it-works.module.css";
import { moduleClasses } from "../module-classes";

const ui = moduleClasses(uiModule);
const styles = moduleClasses(stylesModule);

const t = copy.web.howItWorks;

export async function generateMetadata(): Promise<Metadata> {
  await serverLocale();
  return { title: t.title, description: t.description };
}

/**
 * How FleetTrust works, after the website mockup: eyebrow, a two-line serif headline with an
 * accent line and a soft photo, numbered step cards joined by dotted arrows, what verification
 * covers and a trust strip. Static: no API calls.
 */
export default async function HowItWorksPage() {
  await serverLocale();
  const steps: readonly [IconName, IconName, string, string][] = [
    ["search", "pin", t.step1Title, t.step1Body],
    ["file", "message", t.step2Title, t.step2Body],
    ["users", "check", t.step3Title, t.step3Body],
  ];
  const ticks: readonly [IconName, string][] = [
    ["shield", t.evidenceKicker],
    ["clock", t.directKicker],
    ["bell", copy.web.site.footerPointAlerts],
  ];

  return (
    <div className={styles("page")}>
      <section className={`${ui("wrap")} ${styles("hero")}`} aria-labelledby="how-title">
        <div className={styles("heroCopy")}>
          <p className={ui("eyebrow")}>{t.kicker}</p>
          <h1 id="how-title" className={`${ui("display")} ${styles("title")}`}>
            <span>{t.heroTitle}</span>
            <span className={ui("accent")}>{t.heroAccent}</span>
          </h1>
          <p className={ui("lede")}>{t.heroIntro}</p>
          <ButtonLink large href="/search">
            {t.findService} <Icon name="arrow" size={18} />
          </ButtonLink>
          <ul className={ui("ticks")}>
            {ticks.map(([icon, text]) => (
              <li key={text}>
                <Icon name={icon} size={18} />
                {text}
              </li>
            ))}
          </ul>
        </div>
        <div className={styles("art")}>
          <span className={styles("sun")} aria-hidden="true" />
          <Image
            className={`${ui("photo")} ${styles("artPhoto")}`}
            src={mechanicImage}
            alt={copy.web.home.mechanicImageAlt}
            sizes="(max-width: 900px) 100vw, 46vw"
            priority
          />
        </div>
      </section>

      <section className={styles("steps")} aria-labelledby="steps-title">
        <div className={ui("wrap")}>
          <p className={`${ui("eyebrow")} ${styles("center")}`}>{t.stepsKicker}</p>
          <h2 id="steps-title" className={ui("sectionTitle")}>
            {t.stepsTitle}
          </h2>
          <ol className={styles("stepList")}>
            {steps.map(([art, small, title, body], index) => (
              <li key={title} className={styles("step")}>
                <div className={styles("stepHead")}>
                  <span className={styles("number")} aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className={styles("stepArt")} aria-hidden="true">
                    <Icon name={art} size={44} />
                  </span>
                </div>
                <h3>{title}</h3>
                <p>{body}</p>
                <span className={styles("stepFoot")} aria-hidden="true">
                  <Icon name={small} size={22} />
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className={`${ui("wrap")} ${styles("pair")}`}>
        <section className={`${ui("card")} ${styles("pairCard")}`} aria-labelledby="evidence-title">
          <span className={ui("disc")} aria-hidden="true">
            <Icon name="shield" size={26} />
          </span>
          <div>
            <p className={ui("eyebrow")}>{t.evidenceCardTitle}</p>
            <h2 id="evidence-title">{t.evidenceTitle}</h2>
            <ul className={styles("checks")}>
              <li>
                <Icon name="check" size={18} /> {t.evidenceBusiness}
              </li>
              <li>
                <Icon name="check" size={18} /> {t.evidenceLocation}
              </li>
            </ul>
            <p className={styles("muted")}>{copy.web.provider.verificationNote}</p>
          </div>
        </section>
        <section className={`${ui("card")} ${styles("pairCard")}`} aria-labelledby="direct-title">
          <span className={ui("disc")} aria-hidden="true">
            <Icon name="users" size={26} />
          </span>
          <div>
            <h2 id="direct-title">{t.directTitle}</h2>
            <p className={styles("muted")}>{t.directBody}</p>
            <Link className={ui("arrowLink")} href="/search">
              {t.browseProviders} <Icon name="arrow" size={17} />
            </Link>
          </div>
        </section>
      </div>

      <div className={ui("wrap")}>
        <p className={styles("strip")}>
          <span className={styles("stripLead")}>
            <Icon name="shield" size={24} />
            <strong>{t.evidenceRanking}</strong>
          </span>
          <span className={styles("stripRest")}>
            <Icon name="check" size={20} />
            {copy.web.site.footerPointPrices}
          </span>
        </p>
      </div>
    </div>
  );
}

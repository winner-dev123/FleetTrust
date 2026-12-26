import { copy, fill } from "@fleettrust/copy";
import { CATEGORY_LABELS, type ProviderCategory } from "@fleettrust/types";
import Image from "next/image";
import Link from "next/link";

import { ButtonLink } from "@/components/button";
import { Icon, type IconName } from "@/components/icon";
import { webEnv } from "@/env";
import { CATEGORY_ICONS } from "@/lib/category-icons";
import { serverLocale } from "@/lib/locale-server";

import roadsideImage from "../../../public/images/fleettrust-roadside.webp";
import { HomeSearch } from "./home-search";
import stylesModule from "./home.module.css";
import uiModule from "./public.module.css";
import { SiteIcon } from "./site-icons";
import { moduleClasses } from "./module-classes";

const styles = moduleClasses(stylesModule);
const ui = moduleClasses(uiModule);

const t = copy.web.home;

/** Service shortcuts, each opening a real category search. */
const SERVICES: readonly { category: ProviderCategory; note: () => string }[] = [
  { category: "workshop", note: () => t.serviceWorkshop },
  { category: "towing", note: () => t.serviceTowing },
  { category: "tyres", note: () => t.serviceTyres },
  { category: "fuel_station", note: () => t.serviceFuel },
  { category: "mobile_mechanic", note: () => t.serviceMobile },
  { category: "parts", note: () => t.serviceParts },
];

/**
 * Home page, after the website mockup: a two-line headline with an accent line, two actions and
 * three ticks beside a wide photo, the search bar floating over the photo's edge, a row of
 * services and three value cards. Claims are limited to what the product really does.
 */
export default async function HomePage() {
  await serverLocale();
  const ticks: readonly [IconName, string][] = [
    ["shield", copy.web.site.footerPointEvidence],
    ["check", copy.web.site.footerPointPrices],
    ["bell", copy.web.site.footerPointAlerts],
  ];
  const values: readonly [IconName, string, string][] = [
    ["shield", t.verifiedTitle, t.verifiedBody],
    ["bell", t.alertsCardLabel, t.alertsCardValue],
    ["search", t.trustTitle, t.trustBody],
  ];

  return (
    <div className={styles("home")}>
      <section className={styles("hero")} aria-labelledby="hero-heading">
        <div className={styles("band")} aria-hidden="true">
          <div className={styles("photo")}>
            <Image
              className={ui("photo")}
              src={roadsideImage}
              alt=""
              fill
              priority
              sizes="(max-width: 900px) 100vw, 58vw"
            />
          </div>
        </div>
        <div className={`${ui("wrap")} ${styles("heroGrid")}`}>
          <div className={styles("heroCopy")}>
            <p className={`${ui("eyebrow")} ${ui("dash")}`}>{t.eyebrow}</p>
            <h1 id="hero-heading" className={ui("display")}>
              <span>{t.titleLead}</span>
              <span>
                {t.titleRest} <em className={ui("accent")}>{t.titleEm}</em>
              </span>
            </h1>
            <p className={ui("lede")}>{t.intro}</p>
            <div className={ui("actions")}>
              <ButtonLink large href="/search">
                {copy.web.nav.findServices} <Icon name="arrow" size={18} />
              </ButtonLink>
              <ButtonLink large variant="secondary" href="/how-it-works">
                <SiteIcon name="play" size={20} /> {copy.web.nav.howItWorks}
              </ButtonLink>
            </div>
            <ul className={ui("ticks")}>
              {ticks.map(([icon, text]) => (
                <li key={text}>
                  <Icon name={icon} size={17} />
                  {text}
                </li>
              ))}
            </ul>
          </div>
          {/* Phones: the photo sits under the text (the wide one is the band's background). */}
          <Image
            className={`${ui("photo")} ${styles("phonePhoto")}`}
            src={roadsideImage}
            alt={t.roadsideImageAlt}
            sizes="100vw"
          />
        </div>
        <div className={`${ui("wrap")} ${styles("dock")}`}>
          <HomeSearch />
        </div>
      </section>

      <section className={`${ui("wrap")} ${styles("services")}`} aria-labelledby="services-heading">
        <h2 id="services-heading" className={`${ui("eyebrow")} ${styles("servicesTitle")}`}>
          {t.servicesKicker}
        </h2>
        <ul className={styles("serviceRow")}>
          {SERVICES.map((item) => (
            <li key={item.category}>
              <Link className={styles("service")} href={`/search?category=${item.category}`}>
                <span className={ui("disc")}>
                  <Icon name={CATEGORY_ICONS[item.category]} size={26} />
                </span>
                <span>
                  <strong>{CATEGORY_LABELS[item.category]}</strong>
                  <small>{item.note()}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <ul className={`${ui("wrap")} ${styles("values")}`}>
        {values.map(([icon, title, body]) => (
          <li key={title} className={`${ui("card")} ${styles("value")}`}>
            <span className={`${ui("disc")} ${ui("discLarge")}`}>
              <Icon name={icon} size={32} />
            </span>
            <div>
              <h2>{title}</h2>
              <p>{body}</p>
            </div>
          </li>
        ))}
      </ul>

      {webEnv.appEnv !== "production" ? (
        <p className={`${ui("wrap")} ${styles("envNote")}`}>
          <span>{fill(t.environment, { name: webEnv.appEnv })}</span>
        </p>
      ) : null}
    </div>
  );
}

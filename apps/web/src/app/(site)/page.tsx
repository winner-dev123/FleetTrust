import { copy, fill } from "@fleettrust/copy";
import { CATEGORY_LABELS, type ProviderCategory } from "@fleettrust/types";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";

import { Icon, type IconName } from "@/components/icon";
import { webEnv } from "@/env";
import { PHOTOS } from "@/lib/photos";
import { serverLocale } from "@/lib/locale-server";

import heroImage from "../../../public/images/fleettrust-hero.webp";
import mechanicImage from "../../../public/images/fleettrust-mechanic.webp";
import roadsideImage from "../../../public/images/fleettrust-roadside.webp";
import serviceFuelPhoto from "../../../public/images/service-fuel.webp";
import serviceMobilePhoto from "../../../public/images/service-mobile.webp";
import serviceTowingPhoto from "../../../public/images/service-towing.webp";
import serviceTyresPhoto from "../../../public/images/service-tyres.webp";
import serviceWorkshopPhoto from "../../../public/images/service-workshop.webp";
import { HomeSearch } from "./home-search";
import styles from "./home.module.css";
import { StoryChapter } from "./story-strip";

const t = copy.web.home;

/** Class name from home.module.css (empty if it doesn't exist). */
const cls = (name: string): string => styles[name] ?? "";

/** Service shortcuts (Figma Make design), each opening a real category search. */
const SERVICES: readonly {
  note: string;
  icon: IconName;
  category: ProviderCategory;
  photo: StaticImageData;
}[] = [
  {
    get note() {
      return t.serviceWorkshop;
    },
    icon: "tools",
    category: "workshop",
    photo: serviceWorkshopPhoto,
  },
  {
    get note() {
      return t.serviceTowing;
    },
    icon: "tow",
    category: "towing",
    photo: serviceTowingPhoto,
  },
  {
    get note() {
      return t.serviceTyres;
    },
    icon: "tyre",
    category: "tyres",
    photo: serviceTyresPhoto,
  },
  {
    get note() {
      return t.serviceFuel;
    },
    icon: "fuel",
    category: "fuel_station",
    photo: serviceFuelPhoto,
  },
  {
    get note() {
      return t.serviceMobile;
    },
    icon: "wrench",
    category: "mobile_mechanic",
    photo: serviceMobilePhoto,
  },
];

const READS: readonly { title: string; photo: StaticImageData; query: string }[] = [
  {
    get title() {
      return t.readTyres;
    },
    photo: PHOTOS.tyrePressure,
    query: "tyre",
  },
  {
    get title() {
      return t.readKit;
    },
    photo: PHOTOS.roadsideKit,
    query: "kit",
  },
  {
    get title() {
      return t.readQuotes;
    },
    photo: PHOTOS.serviceEstimate,
    query: "quote",
  },
];

/**
 * Home page, built from the FleetTrust Figma Make design: search first, emergency one tap away,
 * and what FleetTrust does (and doesn't). Claims are limited to what the product really does.
 */
export default async function HomePage() {
  await serverLocale();
  return (
    <div className={cls("home")}>
      <section className={cls("hero")} aria-labelledby="hero-heading">
        {/* The photo is the whole banner background; a veil keeps the text side readable. */}
        <Image
          className={cls("heroImage")}
          src={heroImage}
          alt={t.heroImageAlt}
          fill
          priority
          sizes="100vw"
        />
        <div className={cls("heroVeil")} aria-hidden="true" />
        <div className={cls("heroGlow")} />
        <div className={`${cls("container")} ${cls("heroGrid")}`}>
          <div className={cls("heroCopy")}>
            <p className={cls("eyebrow")}>
              <span>
                <Icon name="shield" size={14} />
              </span>
              {t.eyebrow}
            </p>
            <h1 id="hero-heading">
              {t.titleLead}
              <br />
              {t.titleRest} <em>{t.titleEm}</em>
            </h1>
            <p className={cls("lead")}>{t.intro}</p>
            <HomeSearch />
            <div className={cls("trustRow")}>
              <span className={cls("badges")} aria-hidden="true">
                <span>
                  <Icon name="shield" size={15} />
                </span>
                <span>
                  <Icon name="check" size={15} />
                </span>
                <span>
                  <Icon name="search" size={15} />
                </span>
              </span>
              <span>
                <strong>{t.trustTitle}</strong>
                <small>{t.trustBody}</small>
              </span>
            </div>
          </div>
          <div className={cls("heroVisual")}>
            <div className={`${cls("floatingCard")} ${cls("verifiedCard")}`}>
              <span className={cls("floatingIcon")}>
                <Icon name="shield" size={22} />
              </span>
              <span>
                <strong>{t.verifiedTitle}</strong>
                <small>{t.verifiedBody}</small>
              </span>
            </div>
            <div className={`${cls("floatingCard")} ${cls("alertsCard")}`}>
              <span className={cls("statusDot")} />
              <span>
                <small>{t.alertsCardLabel}</small>
                <strong>{t.alertsCardValue}</strong>
              </span>
            </div>
          </div>
        </div>
      </section>

      <StoryChapter part={1} />

      <section
        className={`${cls("services")} ${cls("container")}`}
        aria-labelledby="services-heading"
      >
        <div className={cls("sectionHeading")}>
          <div>
            <span className={cls("kicker")}>{t.servicesKicker}</span>
            <h2 id="services-heading">{t.servicesTitle}</h2>
          </div>
          <Link href="/search">
            {t.viewAllServices} <Icon name="arrow" size={18} />
          </Link>
        </div>
        <ul className={cls("serviceGrid")}>
          {SERVICES.map((item) => (
            <li key={item.category} data-reveal>
              <Link className={cls("serviceCard")} href={`/search?category=${item.category}`}>
                <span className={cls("servicePhoto")}>
                  <Image src={item.photo} alt="" fill sizes="(max-width: 760px) 100vw, 240px" />
                </span>
                <span className={cls("serviceIcon")}>
                  <Icon name={item.icon} size={26} />
                </span>
                <span>
                  <strong>{CATEGORY_LABELS[item.category]}</strong>
                  <small>{item.note}</small>
                </span>
                <span className={cls("roundArrow")}>
                  <Icon name="arrow" size={17} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <StoryChapter part={2} />

      <section className={cls("howSection")} id="how" aria-labelledby="how-heading">
        <div className={`${cls("container")} ${cls("howGrid")}`}>
          <div className={cls("photoStack")} data-reveal>
            <Image
              className={cls("mechanicPhoto")}
              src={mechanicImage}
              alt={t.mechanicImageAlt}
              sizes="(max-width: 760px) 100vw, 45vw"
            />
            <div className={cls("experienceCard")}>
              <strong>{t.evidenceCardTitle}</strong>
              <span>
                <Icon name="check" size={17} /> {t.evidenceCardLabels}
              </span>
              <span>
                <Icon name="check" size={17} /> {t.evidenceCardRankings}
              </span>
            </div>
          </div>
          <div className={cls("howCopy")} data-reveal>
            <span className={cls("kicker")}>{t.howKicker}</span>
            <h2 id="how-heading">{t.howTitle}</h2>
            <p>{t.howIntro}</p>
            <ol className={cls("steps")}>
              {[
                [t.step1Title, t.step1Body],
                [t.step2Title, t.step2Body],
                [t.step3Title, t.step3Body],
              ].map(([title, body], index) => (
                <li key={title}>
                  <span aria-hidden="true">{`0${String(index + 1)}`}</span>
                  <div>
                    <strong>{title}</strong>
                    <p>{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <StoryChapter part={3} />

      <section
        className={`${cls("roadside")} ${cls("container")}`}
        aria-labelledby="roadside-heading"
      >
        <Image
          className={cls("roadsideImage")}
          data-reveal
          src={roadsideImage}
          alt={t.roadsideImageAlt}
          sizes="(max-width: 760px) 100vw, 45vw"
        />
        <div className={cls("roadsideCopy")} data-reveal>
          <span className={cls("kicker")}>{t.roadsideKicker}</span>
          <h2 id="roadside-heading">{t.roadsideTitle}</h2>
          <p>{t.roadsideBody}</p>
          <div className={cls("roadsideActions")}>
            <Link className={cls("helpButton")} href="/emergency">
              {t.helpNow} <Icon name="arrow" size={18} />
            </Link>
            <span>
              <Icon name="clock" size={19} /> {t.roadsideFree}
            </span>
          </div>
          <small>
            <strong>{t.roadsideDangerLead}</strong> {t.roadsideDangerBody}
          </small>
        </div>
      </section>

      <StoryChapter part={4} />

      <section className={`${cls("stories")} ${cls("container")}`} aria-labelledby="reads-heading">
        <div className={cls("sectionHeading")}>
          <div>
            <span className={cls("kicker")}>{t.readsKicker}</span>
            <h2 id="reads-heading">{t.readsTitle}</h2>
          </div>
          <Link href="/articles">
            {t.exploreHub} <Icon name="arrow" size={18} />
          </Link>
        </div>
        <div className={cls("storyGrid")}>
          {READS.map((read) => (
            <article key={read.query} data-reveal>
              <Image
                className={cls("storyPhoto")}
                src={read.photo}
                alt=""
                sizes="(max-width: 760px) 100vw, 33vw"
              />
              <div>
                <small>{t.readTopic}</small>
                <h3>{read.title}</h3>
                <Link href={`/articles?q=${read.query}`}>
                  {t.readMore} <Icon name="arrow" size={16} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <StoryChapter part={5} />

      <section
        className={`${cls("providerBanner")} ${cls("container")}`}
        id="providers"
        data-reveal
        aria-labelledby="providers-heading"
      >
        <Image
          className={cls("bannerPhoto")}
          src={PHOTOS.workshopTeam}
          alt=""
          fill
          sizes="(max-width: 760px) 100vw, 560px"
        />
        <div>
          <span className={cls("kicker")}>{t.providersKicker}</span>
          <h2 id="providers-heading">{t.providersTitle}</h2>
          <p>{t.providersBody}</p>
        </div>
        <Link className={cls("bannerButton")} href="/for-providers">
          {t.createAccount} <Icon name="arrow" size={18} />
        </Link>
      </section>

      {webEnv.appEnv !== "production" ? (
        <p className={`${cls("container")} ${cls("envNote")}`}>
          <span>{fill(t.environment, { name: webEnv.appEnv })}</span>
        </p>
      ) : null}
    </div>
  );
}

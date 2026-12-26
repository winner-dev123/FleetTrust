"use client";

import { copy } from "@fleettrust/copy";
import type { PublicProviderProfile } from "@fleettrust/types";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Icon } from "@/components/icon";
import { useSession } from "@/lib/session";

import { SiteIcon } from "../../site-icons";
import stylesModule from "./provider.module.css";
import { moduleClasses } from "../../module-classes";

const styles = moduleClasses(stylesModule);

/**
 * Contact details are shown to signed-in people only (OQ-11): the profile is fetched again with
 * the person's token in the browser. Part of the request-a-quote card.
 */
export function ContactDetails({ slug }: { slug: string }) {
  const { api, status } = useSession();
  const [contact, setContact] = useState<PublicProviderProfile["contact"]>(null);

  useEffect(() => {
    if (status !== "signed-in") return;
    let active = true;
    api.provider(slug, { signedIn: true }).then(
      (profile) => {
        if (active) setContact(profile.contact);
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [api, slug, status]);

  return (
    <section aria-labelledby="contact-heading" className={styles("contact")}>
      <h3 id="contact-heading">{copy.web.providerContact.title}</h3>
      {status !== "signed-in" ? (
        <p className={styles("contactRow")}>
          <SiteIcon name="lock" size={20} />
          <span>
            <Link href="/sign-in">{copy.web.providerContact.signIn}</Link>{" "}
            {copy.web.providerContact.signInToSee}
          </span>
        </p>
      ) : contact ? (
        <ul className={styles("contactList")}>
          {contact.phone ? (
            <li className={styles("contactRow")}>
              <SiteIcon name="phone" size={20} />
              <span>
                {copy.web.providerContact.phone}{" "}
                <a href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`}>{contact.phone}</a>
              </span>
            </li>
          ) : null}
          {contact.email ? (
            <li className={styles("contactRow")}>
              <SiteIcon name="mail" size={20} />
              <span>
                {copy.web.providerContact.email}{" "}
                <a href={`mailto:${contact.email}`}>{contact.email}</a>
              </span>
            </li>
          ) : null}
          {contact.website ? (
            <li className={styles("contactRow")}>
              <Icon name="globe" size={20} />
              <span>
                {copy.web.providerContact.website}{" "}
                <a href={contact.website} rel="nofollow noopener noreferrer" target="_blank">
                  {contact.website}
                </a>
              </span>
            </li>
          ) : null}
        </ul>
      ) : (
        <p className={styles("contactRow")}>{copy.web.providerContact.none}</p>
      )}
      <p className={styles("contactRow")}>
        <Icon name="shield" size={20} />
        <span>{copy.web.providerContact.paymentNote}</span>
      </p>
    </section>
  );
}

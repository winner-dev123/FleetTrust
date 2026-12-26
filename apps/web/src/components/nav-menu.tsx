"use client";

import { copy, plural } from "@fleettrust/copy";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useId, useState } from "react";

import { badgeText } from "@/lib/inbox-counts";
import { currentHref, type NavItem } from "@/lib/nav";

import { Icon } from "./icon";

/**
 * A navigation list that collapses behind a "Menu" button on small screens (a disclosure:
 * aria-expanded + aria-controls). On wide screens CSS shows the list and hides the button.
 * `footer` is listed last and collapses with the list (the signed-in account card). `badges`
 * puts an unread number on an item's icon, by href.
 */
export function NavMenu({
  label,
  items,
  sections,
  footer,
  badges,
}: {
  label: string;
  items?: readonly NavItem[];
  sections?: readonly { title: string; items: readonly NavItem[] }[];
  footer?: ReactNode;
  badges?: Readonly<Record<string, { count: number; unread: { one: string; other: string } }>>;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const listId = useId();
  const groups = sections ?? [{ title: "", items: items ?? [] }];
  const current = currentHref(
    pathname,
    groups.flatMap((group) => group.items.map((item) => item.href)),
  );

  const link = (item: NavItem) => {
    const counted = badges?.[item.href];
    const badge = counted ? badgeText(counted.count) : null;
    return (
      <Link
        href={item.href}
        className={item.emergency ? "nav__link nav__link--danger" : "nav__link"}
        aria-current={item.href === current ? "page" : undefined}
        onClick={() => {
          setOpen(false);
        }}
      >
        {item.icon ? (
          <span className="nav__icon">
            <Icon name={item.icon} size={19} />
            {badge ? (
              <span className="count-badge" aria-hidden="true">
                {badge}
              </span>
            ) : null}
          </span>
        ) : null}
        {item.label}
        {counted && badge ? (
          <span className="visually-hidden"> {plural(counted.count, counted.unread)}</span>
        ) : null}
      </Link>
    );
  };

  return (
    <nav aria-label={label}>
      <button
        type="button"
        className="btn btn--ghost nav__toggle"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => {
          setOpen((value) => !value);
        }}
      >
        {open ? copy.web.site.menuClose : copy.web.site.menuOpen}
      </button>
      <ul className="nav__list" id={listId} data-open={open}>
        {sections
          ? sections.map((group, index) => (
              <li key={`${String(index)}-${group.title}`}>
                <p className="app-nav__section">{group.title}</p>
                <ul className="list-plain">
                  {group.items.map((item) => (
                    <li key={item.href} style={{ marginTop: 0 }}>
                      {link(item)}
                    </li>
                  ))}
                </ul>
              </li>
            ))
          : (items ?? []).map((item) => <li key={item.href}>{link(item)}</li>)}
        {footer ? <li className="nav__footer">{footer}</li> : null}
      </ul>
    </nav>
  );
}

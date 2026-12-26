import type { Metadata } from "next";

import { serverLocale } from "@/lib/locale-server";

import { CONTENT } from "./content";
import stylesModule from "../legal/legal.module.css";
import { moduleClasses } from "../module-classes";

const styles = moduleClasses(stylesModule);

export async function generateMetadata(): Promise<Metadata> {
  return CONTENT[await serverLocale()].meta;
}

/** Accessibility statement: the document in the visitor's language. */
export default async function AccessibilityPage() {
  const { Content } = CONTENT[await serverLocale()];
  return (
    <div className={styles("doc")}>
      <Content />
    </div>
  );
}

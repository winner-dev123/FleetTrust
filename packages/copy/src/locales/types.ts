import type { Messages } from "../en.js";

/** Each language is split like the English files, so translators work one file at a time. */
export type RootMessages = Omit<Messages, "web">;
export type WebMessages = Omit<Messages["web"], "app" | "org" | "admin">;
export type WebAppMessages = Messages["web"]["app"];
export type WebOrgMessages = Messages["web"]["org"];
export type WebAdminMessages = Messages["web"]["admin"];

/** Where each page is: what the menu has, what is inside of "My company", and the way back. */
import { rightsOf } from "./rights";
import type { FeatureKey, Role } from "./types";

/** Who is looking, and in which company */
export interface Visitor {
  role: Role;
  features: readonly FeatureKey[];
  /** Takes care of the platform, whatever the company that is open */
  isPlatformAdmin: boolean;
}

const SECTIONS = {
  home: "/",
  services: "/services",
  expenses: "/expenses",
  assistant: "/assistant",
  company: "/settings",
  support: "/support",
  platform: "/platform",
} as const;
export type Section = keyof typeof SECTIONS;

const AREAS = {
  details: "/settings/company",
  team: "/team",
  partners: "/partners",
  forms: "/settings/forms",
  categories: "/settings/categories",
  vocabulary: "/settings/vocabulary",
  history: "/history",
  usage: "/usage",
  plan: "/plan",
  deleted: "/deleted",
} as const;
export type Area = keyof typeof AREAS;

const GROUPS = {
  registers: ["partners", "forms", "categories", "vocabulary"],
  access: ["details", "team", "plan", "usage", "history", "deleted"],
} as const satisfies Record<string, readonly Area[]>;
export type Group = keyof typeof GROUPS;

export const hrefOf = (name: Section | Area): string =>
  ({ ...SECTIONS, ...AREAS })[name];

const canSee = ({ role, features }: Visitor): Record<Area, boolean> => {
  const { seesAll, seesSettings, canWrite } = rightsOf(role);
  return {
    plan: seesAll && features.includes("plans"),
    deleted: canWrite,
    details: seesSettings,
    team: seesAll,
    partners: true,
    forms: seesSettings,
    categories: seesSettings,
    vocabulary: seesSettings,
    history: seesSettings,
    usage:
      seesAll &&
      (features.includes("ai-capture") || features.includes("ai-assistant")),
  };
};

/** The parts of "My company" that this person can open, without the empty groups. */
export function areasFor(visitor: Visitor): { group: Group; areas: Area[] }[] {
  const can = canSee(visitor);
  return (Object.keys(GROUPS) as Group[])
    .map((group) => ({ group, areas: GROUPS[group].filter((one) => can[one]) }))
    .filter(({ areas }) => areas.length > 0);
}

/** What the menu has for this person. */
export function sectionsFor(visitor: Visitor): Section[] {
  const can: Record<Section, boolean> = {
    home: true,
    services: true,
    expenses: true,
    assistant:
      visitor.features.includes("ai-assistant") &&
      rightsOf(visitor.role).canWrite,
    company: areasFor(visitor).length > 0,
    support:
      visitor.features.includes("support") && visitor.role !== "platform",
    platform: visitor.isPlatformAdmin,
  };
  return (Object.keys(SECTIONS) as Section[]).filter((one) => can[one]);
}

/** Other apps that use the data. It is in the account, as each one is of a person. */
export const hasConnections = ({ role, features }: Visitor): boolean =>
  features.includes("mcp") && rightsOf(role).canWrite;

const OWNERS: Record<string, Section | "account"> = {
  "": "home",
  services: "services",
  expenses: "expenses",
  assistant: "assistant",
  settings: "company",
  partners: "company",
  team: "company",
  history: "company",
  usage: "company",
  plan: "company",
  plans: "company",
  credits: "company",
  referrals: "company",
  deleted: "company",
  support: "support",
  platform: "platform",
  account: "account",
  connections: "account",
};

/** What is marked in the menu while a page is open. Null in the ones that are in nothing. */
export const sectionOf = (path: string): Section | "account" | null =>
  OWNERS[path.split("/")[1] ?? ""] ?? null;

/** The menu of a phone. With the one on the side, what is in it is not inside of a page */
export const MORE = "/more";

const PARENTS: [RegExp, string][] = [
  [/^\/services\/./, "/services"],
  [/^\/support\/./, "/support"],
  [/^\/expenses\/./, "/expenses"],
  [/^\/partners\/./, "/partners"],
  [/^\/settings\/forms\/./, "/settings/forms"],
  [/^\/settings\/./, "/settings"],
  [/^\/(partners|team|history|usage|plan|deleted)$/, "/settings"],
  [/^\/(plans|referrals)$/, "/plan"],
  [/^\/plans\/./, "/plans"],
  [/^\/credits$/, "/usage"],
  [/^\/connections$/, "/account"],
  [/^\/(settings|support|account|platform)$/, MORE],
  // Opened from any page, by the button in the middle
  [/^\/assistant$/, "/"],
];

/** The page that each one is inside of. The sections are in none. */
export const parentOf = (path: string): string | null =>
  PARENTS.find(([inside]) => inside.test(path))?.[1] ?? null;

import { existsSync } from "node:fs";
import {
  type Area,
  type Visitor,
  areasFor,
  hasConnections,
  hrefOf,
  parentOf,
  sectionOf,
  sectionsFor,
} from "../src/lib/places";
import type { FeatureKey, Role } from "../src/lib/types";

const EVERYTHING: FeatureKey[] = [
  "emails",
  "ai-capture",
  "ai-assistant",
  "mcp",
  "support",
];
const who = (role: Role, features = EVERYTHING, isPlatformAdmin = false) =>
  ({ role, features, isPlatformAdmin }) satisfies Visitor;
const areasOf = (visitor: Visitor) =>
  areasFor(visitor).flatMap(({ areas }) => areas);

const ALL: Area[] = [
  "partners",
  "forms",
  "categories",
  "vocabulary",
  "details",
  "team",
  "usage",
  "history",
  "deleted",
];

describe("What the menu has", () => {
  it.each<[string, Visitor, string]>([
    ["admin", who("admin"), "home services expenses assistant company support"],
    [
      "manager",
      who("manager"),
      "home services expenses assistant company support",
    ],
    ["staff", who("staff"), "home services expenses assistant company support"],
    ["without AI", who("admin", []), "home services expenses company"],
    [
      "admin of the platform, at home",
      who("admin", EVERYTHING, true),
      "home services expenses assistant company support platform",
    ],
    [
      "admin of the platform, in a company that isn't theirs",
      who("platform", EVERYTHING, true),
      "home services expenses company platform",
    ],
  ])("%s", (_, visitor, sections) => {
    expect(sectionsFor(visitor).join(" ")).toBe(sections);
  });
});

describe("What is in the company", () => {
  it.each<[string, Visitor, Area[]]>([
    ["admin", who("admin"), ALL],
    ["platform", who("platform"), ALL.filter((area) => area !== "deleted")],
    ["manager", who("manager"), ["partners", "team", "usage", "deleted"]],
    ["staff", who("staff"), ["partners", "deleted"]],
  ])("%s", (_, visitor, areas) => {
    expect(areasOf(visitor)).toEqual(areas);
  });

  it("has what the AI used only with something that uses it", () => {
    const has = (...features: FeatureKey[]) =>
      areasOf(who("manager", features)).includes("usage");
    expect(has("emails", "mcp")).toBe(false);
    expect(has("ai-capture")).toBe(true);
    expect(has("ai-assistant")).toBe(true);
  });

  it("has the plan only when it is on, and never for who sees only their own", () => {
    const has = (role: Role, ...features: FeatureKey[]) =>
      areasOf(who(role, features)).includes("plan");
    expect(has("admin")).toBe(false);
    expect(has("admin", "plans")).toBe(true);
    expect(has("manager", "plans")).toBe(true);
    expect(has("staff", "plans")).toBe(false);
  });

  it("has no title over nothing", () => {
    expect(areasFor(who("staff"))).toEqual([
      { group: "registers", areas: ["partners"] },
      { group: "access", areas: ["deleted"] },
    ]);
  });
});

it("other apps are for who can write, where they are on", () => {
  const roles: Role[] = ["admin", "manager", "staff", "platform"];
  expect(roles.filter((role) => hasConnections(who(role)))).toEqual([
    "admin",
    "manager",
    "staff",
  ]);
  expect(hasConnections(who("admin", ["ai-assistant"]))).toBe(false);
});

describe("What is marked in the menu", () => {
  it.each([
    ["/", "home"],
    ["/services", "services"],
    ["/services/new", "services"],
    ["/expenses/1", "expenses"],
    ["/assistant", "assistant"],
    ["/settings", "company"],
    ["/settings/forms/new", "company"],
    ["/partners/1", "company"],
    ["/platform", "platform"],
    ["/account", "account"],
    ["/connections", "account"],
    ["/capture", null],
    ["/new-company", null],
    ["/more", null],
  ])("%s is in %s", (path, section) => {
    expect(sectionOf(path)).toBe(section);
  });
});

describe("The way back", () => {
  it.each([
    ["/", null],
    ["/services", null],
    ["/more", null],
    ["/services/1", "/services"],
    ["/partners/new", "/partners"],
    ["/settings/forms/1", "/settings/forms"],
    ["/connections", "/account"],
    ["/account", "/more"],
    ["/settings", "/more"],
    ["/assistant", "/"],
  ])("%s is inside of %s", (path, parent) => {
    expect(parentOf(path)).toBe(parent);
  });

  it.each(ALL)("%s exists, and is inside of the company", (area) => {
    const href = hrefOf(area);
    expect(sectionOf(href)).toBe("company");
    expect(parentOf(href)).toBe("/settings");
    const page = `src/app/(app)${href}`;
    expect(existsSync(`${page}.tsx`) || existsSync(`${page}/index.tsx`)).toBe(
      true
    );
  });
});

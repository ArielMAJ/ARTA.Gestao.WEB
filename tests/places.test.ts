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

const EVERYTHING: FeatureKey[] = ["emails", "ai-assistant", "mcp"];
const who = (role: Role, features = EVERYTHING) =>
  ({ role, features }) satisfies Visitor;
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
    ["admin", who("admin"), "home services expenses assistant company"],
    ["manager", who("manager"), "home services expenses assistant company"],
    ["staff", who("staff"), "home services expenses assistant company"],
    ["without AI", who("admin", []), "home services expenses company"],
  ])("%s", (_, visitor, sections) => {
    expect(sectionsFor(visitor).join(" ")).toBe(sections);
  });
});

describe("What is in the company", () => {
  it.each<[string, Visitor, Area[]]>([
    ["admin", who("admin"), ALL],
    ["manager", who("manager"), ["partners", "team", "usage", "deleted"]],
    ["staff", who("staff"), ["partners", "deleted"]],
  ])("%s", (_, visitor, areas) => {
    expect(areasOf(visitor)).toEqual(areas);
  });

  it("has what the AI used only with something that uses it", () => {
    const has = (...features: FeatureKey[]) =>
      areasOf(who("manager", features)).includes("usage");
    expect(has("emails", "mcp")).toBe(false);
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

it("other apps are only where they are on", () => {
  expect(hasConnections(who("staff"))).toBe(true);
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
    ["/account", "account"],
    ["/connections", "account"],
    ["/devices", "account"],
    ["/passkeys", "account"],
    ["/referrals", "referrals"],
    ["/confirm/1", "company"],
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
    ["/confirm/1", "/team"],
    ["/settings/forms/1", "/settings/forms"],
    ["/connections", "/account"],
    ["/devices", "/account"],
    ["/passkeys", "/account"],
    ["/referrals", "/more"],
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

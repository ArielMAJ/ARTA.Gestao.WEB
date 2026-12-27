import { existsSync } from "node:fs";
import {
  PLACES,
  beginningOf,
  isOpenEnded,
  kindOf,
  pathOf,
} from "@/lib/ai-places";
import { without } from "@/lib/chat-events";
import type { ChatMessage } from "@/lib/types";

const ID = "0b0e8a52-0000-4000-8000-000000000000";

describe("where a conversation began", () => {
  it.each([
    [`services/${ID}`, "service", `/services/${ID}`],
    [`expenses/${ID}`, "expense", `/expenses/${ID}`],
    [`partners/${ID}`, "partner", `/partners/${ID}`],
    [`forms/${ID}`, "form", `/settings/forms/${ID}`],
    ["new/service", "newService", "/services/new"],
    ["new/expense", "newExpense", "/expenses"],
    ["new/partner", "newPartner", "/partners/new"],
    ["new/form", "newForm", "/settings/forms/new"],
    ["services", "services", "/services"],
    ["categories", "categories", "/settings/categories"],
    ["company", "company", "/settings/company"],
    ["team", "team", "/team"],
    ["history", "history", "/history"],
    // The page of the assistant, and one that this version doesn't know
    ["", null, null],
    ["other/1", null, null],
  ])("%s is %s, in %s", (about, kind, path) => {
    expect([kindOf(about), pathOf(about)]).toEqual([kind, path]);
  });

  it("has a page for each one", () => {
    for (const kind of Object.keys(PLACES)) {
      const path = kindOf(kind) && pathOf(kind);
      if (!path) continue;
      const page = `src/app/(app)${path}`;
      expect([
        path,
        existsSync(`${page}.tsx`) || existsSync(`${page}/index.tsx`),
      ]).toEqual([path, true]);
    }
  });
});

it("a suggestion is only the beginning when it ends open", () => {
  expect(isOpenEnded("O valor correto é…")).toBe(true);
  expect(isOpenEnded("Marcar como pago")).toBe(false);
  expect(beginningOf("O valor correto é…")).toBe("O valor correto é ");
});

it("what was corrected doesn't wait anymore", () => {
  const message = (capture_id: string | null, settled = {}) =>
    ({ capture_id, settled }) as ChatMessage;
  const before = [message(null), message("a", { 0: "saved" }), message("b")];
  const after = without([{ capture_id: "a", position: 1 }], before);
  expect(after[1].settled).toEqual({ 0: "saved", 1: "left" });
  expect([after[0], after[2]]).toEqual([before[0], before[2]]);
  expect(without(undefined, before)).toEqual(before);
});

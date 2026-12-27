import { asSaved, isAnswer, withCorrections } from "@/lib/ended";
import type { Change, Draft } from "@/lib/types";

const change = (field: string, after: string | null): Change => ({
  field,
  label: "",
  type: "text",
  before: after && "Antes",
  after,
});
const draft = (over: Partial<Draft>): Draft => ({
  kind: "service",
  fields: {},
  unsure: [],
  problems: [],
  partner_name: "",
  written_total: null,
  ...over,
});

describe("what a card was when it was saved", () => {
  const read = { notes: "Lido", status: "done" as const };
  const card = draft({
    fields: { ...read, id: "1" },
    changes: [change("notes", "Lido")],
  });
  it("is what the AI said, when nothing was corrected", () => {
    const sent = { ...read, capture: { id: "2", position: 0 } };
    expect(asSaved(card, read, sent)).toEqual({
      fields: { ...read, id: "1" },
      changes: card.changes,
    });
  });
  it("is what the person wrote, and not what the AI said", () => {
    expect(asSaved(card, read, { ...read, notes: "Corrigido" })).toEqual({
      fields: { ...read, id: "1", notes: "Corrigido" },
      changes: [],
    });
  });
});

describe("the changes of a short card", () => {
  it("say what was corrected in it", () => {
    const card = draft({
      kind: "category",
      fields: { label: "Fardas" },
      changes: [change("name", "Fardas")],
    });
    expect(withCorrections(card, { label: "Uniformes" })).toEqual([
      change("name", "Uniformes"),
    ]);
    expect(withCorrections(card, { label: "Fardas" })).toEqual(card.changes);
  });
  it("don't change what was only said to have changed", () => {
    const card = draft({
      kind: "glossary",
      fields: { text: "a" },
      changes: [change("vocabulary", null)],
    });
    expect(withCorrections(card, { text: "b" })).toEqual(card.changes);
  });
  it("aren't guessed for a type of service", () => {
    const form = { name: "Guincho", icon: "truck", fields: [], lines: [] };
    const card = draft({
      kind: "field",
      fields: { form },
      changes: [change("fields", "x")],
    });
    expect(withCorrections(card, { form: { ...form, name: "B" } })).toEqual([]);
  });
});

it("knows which cards have nothing to save", () => {
  expect(isAnswer({ kind: "found" })).toBe(true);
  expect(isAnswer({ kind: "reply" })).toBe(true);
  expect(isAnswer({ kind: "remove" })).toBe(false);
});

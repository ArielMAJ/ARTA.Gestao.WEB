import { byAge, eventReader } from "@/lib/chat-events";
import type { ChatSummary } from "@/lib/types";

describe("what comes in pieces", () => {
  const whole =
    'data: {"type":"text","text":"Olá"}\n\n: still here\n\n' +
    'data: {"type":"clear"}\n\ndata: {"type":"tool","name":"x"}\n\n';
  it.each([1, 7, 1000])("is the same when it is cut each %i", (size) => {
    const read = eventReader();
    const found = [];
    for (let at = 0; at < whole.length; at += size) {
      found.push(...read(whole.slice(at, at + size)));
    }
    expect(found).toEqual([
      { type: "text", text: "Olá" },
      { type: "clear" },
      { type: "tool", name: "x" },
    ]);
  });
  it("waits for the end of each one", () => {
    expect(eventReader()('data: {"type":')).toEqual([]);
  });
});

it("puts the conversations in groups by their age", () => {
  const now = new Date(2026, 11, 26, 9);
  const at = (day: number, hour: number): ChatSummary => ({
    id: `${day}`,
    title: "",
    updated_at: new Date(2026, 11, day, hour).toISOString(),
    is_writing: false,
  });
  const groups = byAge([at(26, 0), at(25, 23), at(20, 1), at(2, 1)], now);
  expect(groups.map(({ age }) => age)).toEqual([
    "today",
    "yesterday",
    "week",
    "older",
  ]);
});

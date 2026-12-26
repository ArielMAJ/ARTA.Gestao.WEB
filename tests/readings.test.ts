import { type Job, readJobs } from "@/lib/jobs";

const DAY = 24 * 3600_000;
const job = (fields: Partial<Job>): Job => ({
  id: "a",
  kind: "audio",
  state: "reading",
  began: 0,
  done: [],
  ...fields,
});
const found = { capture_id: "a", drafts: [{}, {}] } as unknown as Job["found"];

test("what still needs someone comes back", () => {
  const jobs = [
    job({}),
    job({ state: "ready", found, done: [0] }),
    job({ state: "failed" }),
  ];
  expect(readJobs(JSON.stringify(jobs), DAY)).toHaveLength(3);
});

test("what is finished, old or strange doesn't", () => {
  const over = job({ state: "ready", found, done: [0, 1] });
  expect(readJobs(JSON.stringify([over]), DAY)).toEqual([]);
  expect(readJobs(JSON.stringify([job({})]), 8 * DAY)).toEqual([]);
  for (const text of [null, "", "{", "3"])
    expect(readJobs(text, 0)).toEqual([]);
});

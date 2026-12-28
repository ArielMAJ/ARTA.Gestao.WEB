import { sameDay } from "../src/lib/dates";
import { safePath, safeText, trail } from "../src/lib/trail";

const ID = "1a68b971-c94b-4863-bbd2-fcd926e2655b";

describe("What goes with a ticket", () => {
  beforeEach(trail.clear);

  it("never has what opens something", () => {
    expect(safePath(`/companies/${ID}/services?search=ana`)).toBe(
      `/companies/${ID}/services`
    );
    expect(safePath("/invitations/Xk29aQzP")).toBe("/invitations/…");
    expect(safePath("/i/abcdefghijklmnopqrstuvwxyzabc")).toBe("/i/…");
    const said = safeText(
      "Failed for ana@example.com at https://a.b/i/Xk29aQzP?t=1 with eyJhbGci.eyJzdWIi.x"
    );
    expect(said).toBe("Failed for … at https://a.b/i/… with …");
    expect(safeText("at https://a.b/_expo/static/js/web/entry-9f.js:1:2")).toBe(
      "at https://a.b/entry-9f.js:1:2"
    );
  });

  it("has only the last ones", () => {
    for (let index = 0; index < 50; index++) {
      trail.asked("GET", `/services/${index}`, 200, Date.now());
      trail.failed(new Error(`${index}`));
    }
    const { requests, errors } = trail.read();
    expect([requests.length, errors.length]).toEqual([30, 20]);
    expect(requests.at(-1)?.path).toBe("/services/49");
    expect(errors.at(-1)).toContain("Error: 49");
  });

  it("says where they were before asking for help", () => {
    ["/", "/services", "/services/new", "/more", "/support"].forEach(
      trail.visited
    );
    expect(trail.read().page).toBe("/ > /services > /services/new");
  });
});

it("says the day in few words", () => {
  const now = new Date(2026, 11, 27, 10);
  const at = (day: number) => new Date(2026, 11, day, 9, 12).toISOString();
  expect(sameDay(at(27), now)).toMatch(/^Today, /);
  expect(sameDay(at(26), now)).toMatch(/^Yesterday, /);
  expect(sameDay(at(12), now)).not.toMatch(/:/);
});

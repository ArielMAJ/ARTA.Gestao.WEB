const page = { href: "https://app.test/login", search: "", origin: "" };
const kept = new Map<string, string>();
const window = {
  location: page,
  history: {
    state: null,
    replaceState: (_: unknown, __: string, address: string) => {
      page.href = `https://app.test${address}`;
      page.search = "";
    },
  },
} as Record<string, unknown>;
window.self = window.top = window;

beforeAll(() => {
  page.origin = "https://app.test";
  const browser = {
    window,
    sessionStorage: {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    },
  };
  for (const [name, value] of Object.entries(browser))
    Object.defineProperty(globalThis, name, { value, configurable: true });
});

const LOGIN = { authorize_url: "https://sso.test/a", client_id: "gestao" };

/** ARTA always comes back to a new page, which remembers nothing */
async function open() {
  jest.resetModules();
  return import("../src/lib/arta.web");
}
async function begin(
  connecting: string | null = null,
  provider: "arta" | "google" = "arta"
) {
  let address = "";
  const arta = await open();
  await arta.goToArta(provider, LOGIN, connecting, (to) => (address = to));
  return new URL(address).searchParams;
}
async function comeBack(search: string) {
  page.search = search;
  return (await open()).takeArtaReturn;
}

it("goes to ARTA with what proves who began it", async () => {
  const sent = await begin();
  expect(sent.get("redirect_uri")).toBe("https://app.test/login/arta");
  expect(sent.get("code_challenge_method")).toBe("S256");
  expect(sent.get("state")).toHaveLength(43);
  // What proves it stays here
  const { verifier } = JSON.parse(kept.get("gestao.arta")!);
  expect(sent.toString()).not.toContain(verifier);
});

it("takes what comes back once, and leaves nothing behind", async () => {
  const sent = await begin("7");
  const take = await comeBack(`?code=abc&state=${sent.get("state")}`);
  const answer = take();
  expect(answer.given?.code).toBe("abc");
  expect(answer.connecting).toBe("7");
  expect(page.href).toBe("https://app.test/login/arta");
  expect(kept.size).toBe(0);
  // The page can be made twice while it opens
  expect(take()).toBe(answer);
});

it("remembers which one it was, and when something went wrong there", async () => {
  const google = await begin(null, "google");
  const take = await comeBack(`?code=abc&state=${google.get("state")}`);
  expect(take()).toMatchObject({ provider: "google", failed: false });
  const again = await begin(null, "google");
  const failed = await comeBack(
    `?error=server_error&state=${again.get("state")}`
  );
  expect(failed()).toMatchObject({
    provider: "google",
    given: null,
    failed: true,
    gaveUp: false,
  });
});

it("keeps what waits while another login shows that the account is theirs", async () => {
  const waiting = {
    ticket: "t",
    email: "ana@example.com",
    ways: ["google"],
    provider: "arta" as const,
  };
  let address = "";
  const arta = await open();
  await arta.goToArta("google", LOGIN, null, (to) => (address = to), waiting);
  const sent = new URL(address).searchParams;
  // The ticket isn't for the other site
  expect(address).not.toContain("ana");
  const take = await comeBack(`?code=abc&state=${sent.get("state")}`);
  expect(take()).toMatchObject({ provider: "google", pending: waiting });
  expect(kept.size).toBe(0);
});

it("ignores a login that began somewhere else", async () => {
  await begin();
  const take = await comeBack("?code=of-someone-else&state=other");
  expect(take()).toMatchObject({ given: null, isNew: false });
  const none = await comeBack("?code=of-someone-else&state=null");
  kept.clear();
  expect(none().given).toBeNull();
});

it("knows who gave up, and who only opened the page", async () => {
  const sent = await begin();
  const take = await comeBack(
    `?error=access_denied&state=${sent.get("state")}`
  );
  expect(take()).toMatchObject({ given: null, gaveUp: true, failed: false });
  expect((await comeBack(""))().isNew).toBe(true);
});

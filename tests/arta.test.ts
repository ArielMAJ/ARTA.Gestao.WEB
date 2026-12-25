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
async function begin(connecting: string | null = null) {
  let address = "";
  const arta = await open();
  await arta.goToArta(LOGIN, connecting, (to) => (address = to));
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
  expect(take()).toMatchObject({ given: null, gaveUp: true });
  expect((await comeBack(""))().isNew).toBe(true);
});

import { readFileSync } from "node:fs";
import { settings } from "../src/lib/settings-storage.web";

const storage = () => {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key),
  };
};
const root = { dataset: {} as { mode?: string } };
const bar = { content: "" };
const home = { isOpen: false };
const place = { href: "https://app.test/login" };

/** What runs before the page is drawn */
const start = () => {
  const page = readFileSync("public/index.html", "utf8");
  const from = page.indexOf("<script>") + "<script>".length;
  new Function(page.slice(from, page.indexOf("</script>")))();
};

beforeAll(() => {
  const browser = {
    localStorage: storage(),
    sessionStorage: storage(),
    document: { documentElement: root, querySelector: () => bar },
    addEventListener: () => undefined,
    location: place,
    history: {
      state: null,
      replaceState: (_: unknown, __: string, address: URL) =>
        void (place.href = address.href),
    },
    matchMedia: (what: string) => ({
      matches: home.isOpen && what.includes("standalone"),
    }),
    navigator: { userAgent: "", platform: "", maxTouchPoints: 0 },
  };
  for (const [name, value] of Object.entries(browser))
    Object.defineProperty(globalThis, name, { value, configurable: true });
});

it("opens as another website asks, only in this visit", async () => {
  await settings.save("gestao.theme", "light");
  place.href += "?theme=dark&language=es&page=2";
  start();
  expect(root.dataset.mode).toBe("dark");
  expect(place.href).toBe("https://app.test/login?page=2");
  expect(await settings.read("gestao.theme")).toBe("dark");
  expect(await settings.read("gestao.language")).toBe("es");
  expect(localStorage.getItem("gestao.theme")).toBe("light");

  await settings.save("gestao.theme", "light");
  expect(await settings.read("gestao.theme")).toBe("light");
});

it("the bar of the phone has the color of what is under it since the beginning", () => {
  root.dataset = {};
  start();
  expect(bar.content).toBe("#eff2f5");
  place.href += "&theme=dark";
  start();
  expect(bar.content).toBe("#10151b");
  // From the home screen, it goes on from the picture that the phone shows
  home.isOpen = true;
  start();
  expect(bar.content).toBe("#10243f");
});

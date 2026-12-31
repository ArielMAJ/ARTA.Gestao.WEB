import { existsSync, readFileSync } from "node:fs";
import { wayNow } from "../src/lib/install.web";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) Safari";
const ANDROID = "Mozilla/5.0 (Linux; Android 16) Chrome/150 Mobile Safari";

function phone({
  agent = ANDROID,
  isOpen = false,
  isInFrame = false,
  canAsk = false,
}) {
  const self = {};
  const browser = {
    window: {
      self,
      top: isInFrame ? {} : self,
      toInstall: canAsk ? {} : undefined,
    },
    navigator: { userAgent: agent },
    matchMedia: () => ({ matches: isOpen }),
  };
  for (const [name, value] of Object.entries(browser))
    Object.defineProperty(globalThis, name, { value, configurable: true });
}

it.each<[string, Parameters<typeof phone>[0], string | null]>([
  ["an Android that asks", { canAsk: true }, "ask"],
  ["an Android that can't, or a computer", {}, null],
  ["an iPhone", { agent: IPHONE }, "steps"],
  ["an iPhone, already installed", { agent: IPHONE, isOpen: true }, null],
  ["an Android, already installed", { canAsk: true, isOpen: true }, null],
  ["inside of another site", { agent: IPHONE, isInFrame: true }, null],
])("%s", (_, given, way) => {
  phone(given);
  expect(wayNow()).toBe(way);
});

/** The size that is written in the file */
const sizeOf = (path: string) => {
  const file = readFileSync(`public${path}`);
  return `${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`;
};

it("every icon exists, with the size that is said", () => {
  const { icons } = JSON.parse(readFileSync("public/manifest.json", "utf8"));
  const page = readFileSync("public/index.html", "utf8");
  const apple = [
    ...page.matchAll(/apple-touch-icon" sizes="(\S+)" href="(\S+)"/g),
  ].map(([, sizes, src]) => ({ sizes, src }));
  expect([icons.length, apple.length]).toEqual([4, 4]);
  for (const { sizes, src } of [...icons, ...apple]) {
    expect([src, sizeOf(src)]).toEqual([src, sizes]);
  }
});

it("the first picture of each iPhone has the size of its screen", () => {
  const page = readFileSync("public/index.html", "utf8");
  const all = [
    ...page.matchAll(
      /device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d)\).*?href="(\S+)"/g
    ),
  ];
  expect(all.length).toBeGreaterThan(20);
  for (const [, width, height, scale, src] of all) {
    const size = `${Number(width) * Number(scale)}x${Number(height) * Number(scale)}`;
    expect(existsSync(`public${src}`)).toBe(true);
    expect([src, sizeOf(src)]).toEqual([src, size]);
  }
});

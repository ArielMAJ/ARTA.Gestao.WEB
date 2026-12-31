/**
 * Draws the mark of the app in every size that a home screen asks for. Only needed again
 * when the mark changes, with a Playwright from somewhere: `node scripts/icons.mjs <folder
 * with node_modules>`. What it writes is kept in `public/icons`.
 */
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const { chromium } = createRequire(resolve(process.argv[2] ?? ".", "x.js"))(
  "playwright-core"
);
const TO = new URL("../public/icons/", import.meta.url);
const NAVY = "#10243F";

const lines = `
  <path d="M252 330H772M252 500H620" stroke="#F1F5FA" stroke-width="64"/>
  <path d="M232 694 792 676" stroke="#E8F364" stroke-width="150"/>
  <path d="m300 690 62 60 118-130" stroke="${NAVY}" stroke-width="52"/>`;
/** @param around how much of the picture the drawing takes, from its middle */
const mark = (around, corner = 0) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect width="1024" height="1024" rx="${corner}" fill="${NAVY}"/><g transform="translate(512 512) scale(${around}) translate(-512 -540)">${lines}</g></svg>`;

const whole = mark(1, 236);
/** The phone cuts it in its own shape, so the colour goes to the end */
const square = mark(0.96);
/** An Android can cut everything that is out of a circle of 80% */
const inCircle = mark(0.78);

const ICONS = {
  "icon-192": [192, whole],
  "icon-512": [512, whole],
  "maskable-192": [192, inCircle],
  "maskable-512": [512, inCircle],
  "apple-120": [120, square],
  "apple-152": [152, square],
  "apple-167": [167, square],
  "apple-180": [180, square],
};

/** Width, height and pixels for each point of the iPhones and iPads, standing up */
const SCREENS = [
  [320, 568, 2],
  [375, 667, 2],
  [414, 736, 3],
  [375, 812, 3],
  [414, 896, 2],
  [414, 896, 3],
  [390, 844, 3],
  [428, 926, 3],
  [393, 852, 3],
  [430, 932, 3],
  [402, 874, 3],
  [420, 912, 3],
  [440, 956, 3],
  [744, 1133, 2],
  [768, 1024, 2],
  [810, 1080, 2],
  [820, 1180, 2],
  [834, 1112, 2],
  [834, 1194, 2],
  [834, 1210, 2],
  [1024, 1366, 2],
  [1032, 1376, 2],
];

await mkdir(TO, { recursive: true });
await writeFile(new URL("icon.svg", TO), whole);
const browser = await chromium.launch();
const draw = async (name, width, height, scale, body) => {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: scale,
  });
  await page.setContent(
    `<style>*{margin:0}body{height:100vh;display:grid;place-content:center;justify-items:center}svg{display:block}</style>${body}`
  );
  await page.screenshot({
    path: new URL(`${name}.png`, TO).pathname,
    omitBackground: true,
  });
  await page.close();
};
for (const [name, [size, svg]] of Object.entries(ICONS)) {
  const sized = svg.replace("<svg", `<svg width="${size}" height="${size}"`);
  await draw(name, size, size, 1, sized);
}
/** The same first moment as #opening in public/index.html */
const opening = `<style>body{background:${NAVY}}</style>${mark(1).replace("<svg", '<svg width="132" height="132"')}`;
const links = [];
for (const [width, height, scale] of SCREENS) {
  const name = `opening-${width * scale}x${height * scale}`;
  await draw(name, width, height, scale, opening);
  links.push(
    `    <link rel="apple-touch-startup-image" media="(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${scale}) and (orientation: portrait)" href="/icons/${name}.png" />`
  );
}
await browser.close();
console.log(links.join("\n"));

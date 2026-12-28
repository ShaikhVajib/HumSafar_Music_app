import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:5173";
const browser = await chromium.launch({ args: ["--no-sandbox", "--mute-audio"] });

const shots = [
  ["desktop", { width: 1400, height: 950 }],
  ["mobile", { width: 390, height: 844 }],
];

for (const [name, viewport] of shots) {
  const page = await browser.newPage({ viewport });
  await page.goto(`${BASE}/#/categories`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `/home/user/music-app/test/shot-${name}-categories.png` });

  await page.goto(`${BASE}/#/category/wedding`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(9000);
  await page.screenshot({ path: `/home/user/music-app/test/shot-${name}-wedding.png` });

  await page.goto(`${BASE}/#/category/islamic`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: /30 parts/ }).first().click();
  await page.waitForTimeout(1000);
  await page.getByRole("button", { name: "1", exact: true }).first().click();
  await page.waitForTimeout(9000);
  await page.screenshot({ path: `/home/user/music-app/test/shot-${name}-quran.png` });
  await page.close();
}

await browser.close();
console.log("shots done");

import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:5173";

const browser = await chromium.launch({
  args: ["--autoplay-policy=user-gesture-required", "--no-sandbox", "--mute-audio"],
});
const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
page.on("console", (m) => {
  if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 200));
});

console.log("Loading a folder from the device");
await page.goto(`${BASE}/#/local`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);

const chooser = page.waitForEvent("filechooser");
await page.getByRole("button", { name: /Load a folder/ }).first().click();
const fc = await chooser;
await fc.setFiles("/tmp/music-test");
await page.waitForTimeout(2500);

const listed = await page.locator("ol li.row").count();
console.log("songs listed from the folder:", listed);
const title = await page.locator("ol li.row").first().textContent();
console.log("first row:", title?.replace(/\s+/g, " ").trim());

console.log("Pressing play on the app's own button");
await page.locator("ol li.row button").first().click();
await page.waitForTimeout(3000);
const state = await page.evaluate(() => {
  const seek = document.querySelector(".deck .range")?.getAttribute("aria-valuetext");
  const mini = document.querySelector(".deck-mini")?.textContent?.replace(/\s+/g, " ").trim();
  const time = Array.from(document.querySelectorAll(".deck span")).map((s) => s.textContent).filter((t) => /^\d+:\d\d$/.test(t ?? ""));
  return { seek, mini, time };
});
console.log("deck state:", JSON.stringify(state));

await page.waitForTimeout(2500);
const later = await page.evaluate(() => {
  const time = Array.from(document.querySelectorAll(".deck span")).map((s) => s.textContent).filter((t) => /^\d+:\d\d$/.test(t ?? ""));
  return time;
});
console.log("clock a moment later:", later);

console.log("Errors:", errors.length ? errors : "none");
await browser.close();

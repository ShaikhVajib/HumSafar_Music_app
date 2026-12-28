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

console.log("Radio station (plain audio stream)");
await page.goto(`${BASE}/#/tape/radio`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(12000);
const rows = await page.locator("ol li.row").count();
console.log("stations listed:", rows);
if (rows) {
  await page.locator("ol li.row button").first().click();
  await page.waitForTimeout(9000);
  const mini = (await page.locator(".deck-mini").first().textContent())?.replace(/\s+/g, " ").trim();
  console.log("deck says:", mini);
  const status = await page.evaluate(() => {
    const el = document.querySelector(".deck-mini");
    return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
  });
  console.log("status text:", status);
}

console.log("\nCharts tape (iTunes preview through the Audio element)");
await page.goto(`${BASE}/#/tape/charts`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(12000);
const chartRows = await page.locator("ol li.row").count();
console.log("chart songs listed:", chartRows);
if (chartRows) {
  await page.locator("ol li.row button").first().click();
  await page.waitForTimeout(14000);
  const state = await page.evaluate(() => {
    const audio = document.querySelector("audio");
    const el = document.querySelector(".deck-mini");
    return {
      mini: el ? el.textContent.replace(/\s+/g, " ").trim() : "",
      hasAudio: Boolean(audio),
      playing: audio ? !audio.paused : null,
      time: audio ? Math.round(audio.currentTime) : null,
    };
  });
  console.log("player state:", JSON.stringify(state));
}

console.log("\nErrors:", errors.length ? errors : "none");
await browser.close();

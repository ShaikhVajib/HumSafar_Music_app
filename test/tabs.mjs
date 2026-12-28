import { chromium } from "playwright";
const BASE = "http://127.0.0.1:5173";
const browser = await chromium.launch({ args: ["--no-sandbox","--mute-audio"] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errs = [];
page.on("pageerror", (e) => errs.push(String(e).slice(0,160)));

// Go to a tape and start a song so the mini player appears above the tabs
await page.goto(`${BASE}/#/tape/drive`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2400);
await page.locator("ol li.row button").first().click();
await page.waitForTimeout(2000);
console.log("mini player visible:", await page.locator(".deck-mini").isVisible());

// Now every bottom tab must still respond
for (const [label, hrefPart, heading] of [
  ["Browse", "#/categories", "Browse"],
  ["Search", "#/search", "Search"],
  ["Library", "#/library", "Library"],
  ["Radio", "#/tape/radio", "Live Radio"],
  ["Listen Now", "#/", "Listen Now"],
]) {
  await page.locator(`.tabbar a[href="${hrefPart}"]`).click();
  await page.waitForTimeout(1600);
  const found = await page.getByRole("heading", { name: heading }).count();
  console.log(`tab ${label}: url=${page.url().replace(BASE,"")} heading[${heading}]=${found}`);
}

// Mini player tap still opens Now Playing (click-through must not break it)
await page.goto(`${BASE}/#/tape/love`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2200);
await page.locator("ol li.row button").first().click();
await page.waitForTimeout(1800);
await page.locator('.deck-mini button[aria-label^="Open the player"]').click();
await page.waitForTimeout(1400);
console.log("now playing opens from mini bar:", await page.getByText("Now Playing").count());
await page.getByRole("button", { name: "Close the player" }).click();
await page.waitForTimeout(900);
await page.locator('.tabbar a[href="#/library"]').click();
await page.waitForTimeout(1400);
console.log("tab works after closing player:", page.url().includes("/library"));
await browser.close();
console.log("errors:", errs.length ? errs : "none");

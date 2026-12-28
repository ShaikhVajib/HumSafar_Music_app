import { chromium } from "playwright";
const BASE = process.env.BASE ?? "http://127.0.0.1:5173";
const problems = [];
const note = (t) => console.log("  " + t);
const browser = await chromium.launch({ args: ["--no-sandbox", "--mute-audio"] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.on("pageerror", (e) => problems.push(String(e).slice(0, 200)));
page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) problems.push(m.text().slice(0, 200)); });

console.log("1. Listen Now home + tab bar");
await page.goto(`${BASE}/#/`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2200);
note(`Listen Now title: ${await page.getByRole("heading", { name: "Listen Now" }).count()}`);
note(`station tiles: ${await page.locator('a[href^="#/tape/"]').count()}`);
note(`tabs: ${(await page.locator(".tabbar a").allTextContents()).map(s=>s.trim()).join(" | ")}`);

console.log("2. Browse tab -> tap Indian Marriage");
await page.locator('.tabbar a[href="#/categories"]').click();
await page.waitForTimeout(1800);
await page.locator('a[href="#/category/wedding"]').click();
await page.waitForTimeout(3500);
note(`rows: ${await page.locator("ol li.row").count()}`);

console.log("3. Search tab -> type a singer -> results");
await page.locator('.tabbar a[href="#/search"]').click();
await page.waitForTimeout(1200);
await page.locator("#search-field").fill("Arijit Singh");
await page.waitForTimeout(9000);
note(`result rows: ${await page.locator("ol li.row").count()}`);
note(`url now results: ${page.url().includes("/search/")}`);

console.log("4. Library tab");
await page.locator('.tabbar a[href="#/library"]').click();
await page.waitForTimeout(1800);
note(`Library title: ${await page.getByRole("heading", { name: "Library" }).count()}`);
note(`Liked Songs row: ${await page.getByText("Liked Songs").count()}`);

console.log("5. Radio tab opens Live Radio");
await page.locator('.tabbar a[href="#/tape/radio"]').click();
await page.waitForTimeout(4000);
note(`radio heading: ${await page.getByRole("heading", { name: "Live Radio" }).count()}`);

console.log("6. Mini player -> open Now Playing -> close");
await page.goto(`${BASE}/#/tape/drive`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2200);
await page.locator("ol li.row button").first().click();
await page.waitForTimeout(1800);
note(`mini bar visible: ${await page.locator(".deck-mini").isVisible()}`);
await page.locator('.deck-mini button[aria-label^="Open the player"]').click();
await page.waitForTimeout(1500);
note(`Now Playing header: ${await page.getByText("Now Playing").count()}`);
note(`big play button: ${await page.locator('.deck button[aria-label="Play"], .deck button[aria-label="Pause"]').count()}`);
await page.getByRole("button", { name: "Close the player" }).click();
await page.waitForTimeout(1200);
note(`back to page heading: ${await page.getByRole("heading", { name: "Long Drive" }).count()}`);

console.log("7. PWA assets served");
for (const p of ["/manifest.webmanifest", "/sw.js", "/icon-192.png"]) {
  const r = await page.request.get(BASE + p);
  note(`${p}: ${r.status()} ${r.headers()["content-type"] ?? ""}`);
}

await browser.close();
console.log("\n--- problems ---");
console.log(problems.length ? problems : "none");

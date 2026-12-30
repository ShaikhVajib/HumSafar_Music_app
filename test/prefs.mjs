import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:5173";
const problems = [];
const note = (t) => console.log("  " + t);

const browser = await chromium.launch({ args: ["--no-sandbox", "--mute-audio"] });
const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
page.on("pageerror", (e) => problems.push(String(e).slice(0, 200)));
page.on("console", (m) => {
  if (m.type() === "error" && !/Failed to load resource/.test(m.text())) problems.push(m.text().slice(0, 200));
});

// Settings is a full page now (#/settings), with a Back button — the same
// switches the old manage dialog held, one per category/panel plus playback.
async function openSettings() {
  await page.getByRole("button", { name: "Settings" }).first().click();
  await page.waitForTimeout(800);
}
async function backFromSettings() {
  await page.getByRole("button", { name: "Back", exact: true }).first().click();
  await page.waitForTimeout(900);
}
const switches = () => page.locator('[role="switch"]');

console.log("1. Categories page, modern layout");
await page.goto(`${BASE}/#/categories`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2000);
const cards = await page.locator('a[href*="#/category/"]').count();
note(`category cards: ${cards}`);
const foreignHeadings = await page.locator('p[lang="gu"]').count();
note(`Non-English headings shown (should be 0): ${foreignHeadings}`);

console.log("2. The one Settings button (top right) opens the Settings page");
note(`settings gears on the categories page (should be 1): ${await page.getByRole("button", { name: "Settings" }).count()}`);
await openSettings();
note(`settings page opens: ${page.url().includes("#/settings")}`);
note(`switches on the settings page: ${await switches().count()}`);

console.log("3. Hiding a category");
await switches().nth(1).click();
await page.waitForTimeout(500);
await backFromSettings();
const after = await page.locator('a[href*="#/category/"]').count();
note(`cards after hiding one category: ${after} (was ${cards})`);

console.log("4. No foreign-language option anywhere");
await openSettings();
const foreignSwitch = await page.locator('[role="switch"][aria-label]').evaluateAll((els) => els.filter((e) => /[\u0900-\u097F\u0A80-\u0AF1]/.test(e.getAttribute("aria-label") || "")).length);
note(`Non-English switches in settings (should be 0): ${foreignSwitch}`);
await backFromSettings();
const foreignNow = await page.locator('[lang="gu"]').count();
note(`Non-English elements on the page (should be 0): ${foreignNow}`);

console.log("5. The setting survives a reload");
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForTimeout(2000);
note(`cards after reload: ${await page.locator('a[href*="#/category/"]').count()}`);
note(`Non-English headings after reload (should be 0): ${await page.locator('[lang="gu"]').count()}`);

console.log("6. Putting everything back");
await openSettings();
const all = switches();
const count = await all.count();
for (let i = 0; i < count; i++) {
  const state = await all.nth(i).getAttribute("aria-checked");
  if (state === "false") await all.nth(i).click();
}
await page.waitForTimeout(500);
await backFromSettings();
note(`cards after putting them back: ${await page.locator('a[href*="#/category/"]').count()}`);
note(`Non-English headings after putting categories back (should be 0): ${await page.locator('[lang="gu"]').count()}`);

console.log("7. Child categories are managed inside the one Settings");
await page.goto(`${BASE}/#/category/islamic`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2000);
note(`settings gears on a category page (should be 1): ${await page.getByRole("button", { name: "Settings" }).count()}`);
const childChips = await page.locator('button[aria-pressed]').allTextContents();
note(`child category chips: ${childChips.join(" | ")}`);
await openSettings();
note(`switches in Settings (8 categories + 4 parts + 1 playback = 13): ${await switches().count()}`);
// switch off "Aayaat" from inside Settings
const ayat = page.locator('[role="switch"][aria-label="Hide Aayaat"]');
await ayat.scrollIntoViewIfNeeded();
await ayat.click();
await page.waitForTimeout(500);
await backFromSettings();
if (!page.url().includes("category/islamic")) {
  await page.goto(`${BASE}/#/category/islamic`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500);
}
const chipsNow = await page.locator('button[aria-pressed]').allTextContents();
note(`chips after hiding one: ${chipsNow.join(" | ")}`);

console.log("8. The Quran panel still works");
await page.goto(`${BASE}/#/category/islamic`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
await page.getByRole("button", { name: /30 Juz/ }).first().click();
await page.waitForTimeout(1000);
await page.getByRole("button", { name: /Juz 1:/ }).first().click();
await page.waitForTimeout(9000);
note(`ayat shown: ${await page.locator('p[lang="ar"]').count()}`);

console.log("9. Settings is clean: no YouTube key, Keyboard or sources; has version + developer");
await page.goto(`${BASE}/#/`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
await openSettings();
note(`YouTube search key section (should be 0): ${await page.getByText("YouTube search key").count()}`);
note(`Keyboard section (should be 0): ${await page.getByRole("heading", { name: "Keyboard" }).count()}`);
note(`Where the music comes from (should be 0): ${await page.getByText("Where the music comes from").count()}`);
note(`category switches in settings: ${await switches().count()}`);
const mvSwitch = page.locator('[role="switch"][aria-label*="music video" i]');
note(`show music video switch (should be 1): ${await mvSwitch.count()}`);
const mvBefore = await mvSwitch.first().getAttribute("aria-checked");
note(`show music video initial checked: ${mvBefore}`);
if ((await mvSwitch.count()) !== 1) problems.push("Show music video switch missing");
await mvSwitch.first().scrollIntoViewIfNeeded();
await mvSwitch.first().click();
await page.waitForTimeout(400);
const mvAfter = await mvSwitch.first().getAttribute("aria-checked");
note(`show music video after click: ${mvAfter}`);
if (mvAfter === mvBefore) problems.push("Show music video switch did not toggle");
await backFromSettings();
await openSettings();
const mvPersisted = await mvSwitch.first().getAttribute("aria-checked");
note(`show music video persisted after reopen: ${mvPersisted}`);
if (mvPersisted !== mvAfter) problems.push("Show music video setting did not persist");
await mvSwitch.first().scrollIntoViewIfNeeded();
await mvSwitch.first().click();
await page.getByText("Shaikh Vajib").scrollIntoViewIfNeeded();
note(`developer credit shown: ${await page.getByText("Shaikh Vajib").count()}`);
note(`version shown: ${await page.getByText(/Version 1\.\d+(?:\.\d+)?/).count()}`);

console.log("10. A tape shows no non-English line");
await page.goto(`${BASE}/#/tape/drive`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2000);
note(`tape non-English line (should be 0): ${await page.locator('[lang="gu"]').count()}`);
await page.locator("ol li.row").first().waitFor();
const song = await page.locator("ol li.row").first().textContent();
note(`first song: ${song?.replace(/\s+/g, " ").trim().slice(0, 60)}`);

await browser.close();
console.log("\n--- problems ---");
console.log(problems.length ? problems : "none");

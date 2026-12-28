import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:5173";
const problems = [];
const notes = [];

function note(text) {
  notes.push(text);
  console.log("  " + text);
}

async function main() {
  const browser = await chromium.launch({
    args: ["--autoplay-policy=user-gesture-required", "--no-sandbox", "--mute-audio"],
  });
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });

  page.on("console", (msg) => {
    if (msg.type() === "error") problems.push(`console: ${msg.text().slice(0, 300)}`);
  });
  page.on("pageerror", (err) => problems.push(`pageerror: ${String(err).slice(0, 300)}`));

  console.log("1. Home page");
  await page.goto(`${BASE}/#/`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2500);
  const logo = await page.locator('a[aria-label*="HumSafar"]').count();
  note(`logo links with the HumSafar name: ${logo}`);
  const donoLeft = await page.getByText("Dono", { exact: false }).count();
  note(`leftover "Dono" text on the page: ${donoLeft}`);

  console.log("2. Categories page");
  await page.goto(`${BASE}/#/categories`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500);
  const cards = await page.locator('a[href*="#/category/"]').count();
  note(`category cards: ${cards}`);
  const marriage = await page.getByRole("link", { name: /Indian Marriage/ }).count();
  note(`marriage category present: ${marriage > 0}`);
  const islamic = await page.getByRole("link", { name: /Islamic/ }).count();
  note(`islamic category present: ${islamic > 0}`);

  console.log("3. Indian Marriage category + singer filter");
  await page.goto(`${BASE}/#/category/wedding`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(6000);
  let rows = await page.locator("ol li.row").count();
  note(`songs listed on arrival: ${rows}`);
  const singerChips = await page.locator('button[aria-pressed]').count();
  note(`filter buttons on the page: ${singerChips}`);
  const loadMore = page.getByRole("button", { name: /Load 20 more/ });
  note(`"Load 20 more" button present: ${await loadMore.count()}`);

  if (await loadMore.count()) {
    const before = rows;
    await loadMore.first().click();
    await page.waitForTimeout(7000);
    rows = await page.locator("ol li.row").count();
    note(`songs after one more batch: ${rows} (was ${before})`);
  }

  const badshah = page.getByRole("button", { name: "Badshah", exact: true });
  if (await badshah.count()) {
    await badshah.first().click();
    await page.waitForTimeout(7000);
    rows = await page.locator("ol li.row").count();
    note(`songs after picking the singer Badshah: ${rows}`);
    const picked = await page.locator('button[aria-pressed="true"]').allTextContents();
    note(`chosen singer shown as active: ${picked.includes("Badshah")}`);
  } else {
    problems.push("singer chip for Badshah not found on the wedding category");
  }

  console.log("4. Islamic category panels");
  await page.goto(`${BASE}/#/category/islamic`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500);
  const bayanTab = await page.getByRole("button", { name: "Bayan", exact: true }).count();
  const naatTab = await page.getByRole("button", { name: /Naat/ }).count();
  const partsTab = await page.getByRole("button", { name: /30 parts/ }).count();
  const ayatTab = await page.getByRole("button", { name: /Random ayat/ }).count();
  note(`tabs — bayan:${bayanTab} naat:${naatTab} parts:${partsTab} ayat:${ayatTab}`);
  await page.waitForTimeout(5000);
  rows = await page.locator("ol li.row").count();
  note(`bayan songs listed: ${rows}`);

  console.log("5. Quran in thirty parts");
  await page.getByRole("button", { name: /30 parts/ }).first().click();
  await page.waitForTimeout(1200);
  const partButtons = await page.locator('button[aria-pressed]').count();
  note(`part buttons on the grid: ${partButtons}`);
  await page.getByRole("button", { name: "1", exact: true }).first().click();
  await page.waitForTimeout(9000);
  const arabic = await page.locator('p[lang="ar"]').count();
  note(`ayat shown with Arabic text: ${arabic}`);
  const translated = await page.locator("ol li p.text-ink-2").count();
  note(`translations shown: ${translated}`);

  console.log("6. Random ayat");
  await page.getByRole("button", { name: /Random ayat/ }).first().click();
  await page.waitForTimeout(9000);
  const randomArabic = await page.locator('p[lang="ar"]').count();
  note(`random ayat shown: ${randomArabic}`);

  console.log("7. Play from the app's own button");
  await page.goto(`${BASE}/#/tape/drive`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2500);
  await page.locator("ol li.row button").first().click();
  await page.waitForTimeout(9000);
  const state = await page.evaluate(() => {
    const text = document.querySelector(".deck-mini")?.textContent ?? "";
    return text;
  });
  note(`deck mini bar says: ${state.replace(/\s+/g, " ").trim().slice(0, 90)}`);
  const noteText = await page.locator(".deck p[role=status]").first().textContent().catch(() => "");
  note(`note under the title: ${(noteText ?? "").trim().slice(0, 120)}`);
  const playing = await page.evaluate(() => document.querySelector(".deck-mini")?.textContent?.includes("Loading") === false);
  note(`mini bar is not stuck on "Loading": ${playing}`);

  console.log("8. Local folder page");
  await page.goto(`${BASE}/#/local`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  const localHead = await page.getByText("On this device", { exact: false }).count();
  note(`local page rendered: ${localHead > 0}`);
  const loadFolder = await page.getByRole("button", { name: /Load a folder/ }).count();
  note(`"Load a folder" button present: ${loadFolder > 0}`);

  console.log("9. Settings page");
  await page.goto(`${BASE}/#/`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Settings" }).first().click();
  await page.waitForTimeout(800);
  const settingsPage = await page.getByRole("heading", { name: "Settings" }).count();
  note(`settings page opens: ${settingsPage > 0 && page.url().includes("#/settings")}`);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.waitForTimeout(600);
  note(`settings back returns: ${!page.url().includes("#/settings")}`);

  await browser.close();

  console.log("\n--- problems ---");
  if (!problems.length) console.log("none");
  else problems.forEach((p) => console.log(p));
}

main().catch((err) => {
  console.error("TEST CRASHED", err);
  process.exit(1);
});

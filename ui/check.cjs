const assert = require("node:assert/strict");
const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const p = await browser.newPage({ locale: "en-US", viewport: { width: 1320, height: 940 } });
  p.setDefaultTimeout(4000);
  p.on("pageerror", console.log);
  p.on("dialog", async (d) => {
    console.log(d.message());
    await d.accept();
  });
  const shot = (name) =>
    p.screenshot({ path: "docs/" + name + ".png", fullPage: true });
  const fill = (key, val) => p.fill("[name=" + key + "]", val);
  await p.goto("http://127.0.0.1:18475");
  await p.waitForSelector("#welcome");
  await shot("login");
  const name = "demo" + Date.now().toString().slice(-5);
  await p.click("#switch");
  async function auth() {
    await fill("username", name);
    await fill("password", "DemoPass123");
    await p.click("#submitAuth");
    await p.waitForSelector("#total:not(:empty)");
  }
  await auth();
  await p.fill("#month", "2026-12");
  await p.dispatchEvent("#month", "change");
  await p.click("#limit");
  await fill("amount", "3500");
  await p.click("#editor .primary");
  await p.waitForSelector("#modal", { state: "hidden" });
  for (const [title, category, amount, day] of [
    ["Salary", "Salary", "6200", "02"],
    ["Studio rent", "Home", "1750", "04"],
    ["Train pass", "Transport", "110", "07"],
    ["Market groceries", "Food", "265.75", "12"],
    ["Concert tickets", "Leisure", "180", "15"],
  ]) {
    await p.click("#add");
    await fill("title", title);
    await fill("amount", amount);
    await fill("booked", "2026-12-" + day);
    await p.selectOption("[name=category]", category);
    if (category === "Salary") await p.selectOption("[name=type]", "Income");
    await p.click("#editor .primary");
    await p.waitForSelector("#rows >> text=" + title);
  }
  await shot("dashboard");
  await p.setViewportSize({ width: 390, height: 844 });
  const titles = p.locator(".item span:nth-child(2) b");
  const allTitles = await titles.allTextContents();
  assert.equal(allTitles.length, 5);
  const summary = () =>
    p.locator(".grid:not(.bottom), .bottom article:last-child")
      .evaluateAll((nodes) => nodes.map((node) => node.innerHTML));
  const monthly = await summary();
  async function checkRows(expected) {
    assert.deepEqual(await titles.allTextContents(), expected);
    assert.equal(await p.inputValue("#month"), "2026-12");
    assert.equal(await p.innerText("#total"), "3,894.25 zł");
    assert.deepEqual(await summary(), monthly);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
    assert.ok(await p.locator(".filters").evaluate((el) => el.scrollWidth <= el.clientWidth));
  }
  await checkRows(allTitles);
  await p.getByRole("searchbox", { name: "Search descriptions" }).fill("  MARKET  ");
  await checkRows(["Market groceries"]);
  await p.selectOption("#filter", "Home");
  await checkRows([]);
  await p.selectOption("#filter", "Food");
  await p.selectOption("#typeFilter", "Expense");
  await checkRows(["Market groceries"]);
  await shot("mobile");
  await p.selectOption("#typeFilter", "Income");
  await checkRows([]);
  assert.equal(await p.innerText("#rows"), "No transactions for this selection.");
  await p.getByRole("button", { name: "Clear filters" }).click();
  for (const id of ["#search", "#typeFilter", "#filter"])
    assert.equal(await p.inputValue(id), "");
  await checkRows(allTitles);
  console.log("December filters passed at 390px, balance 3,894.25 zł");
  await p.locator(".item").first().click();
  await fill("title", "Tickets edited");
  await p.click("#editor .primary");
  await p.click("text=Tickets edited");
  await p.click("#remove");
  await p.waitForSelector("text=Tickets edited", { state: "detached" });
  await p.click("#logout");
  await p.waitForSelector("#welcome");
  await auth();
  await p.fill("#month", "2026-12");
  await p.dispatchEvent("#month", "change");
  await p.waitForSelector(".item");
  assert.equal(await p.locator(".item").count(), 4);
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

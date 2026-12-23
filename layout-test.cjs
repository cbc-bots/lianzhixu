const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const p = await b.newPage({ viewport: { width: 1417, height: 889 } });
    p.setDefaultTimeout(4000);
    p.on("pageerror", (err) => console.log(err));
    await p.goto(process.env.LX_TEST_URL);
    await p.waitForSelector("table");
    await p.getByText("手机预览").click();
    let f = p.frameLocator("iframe");
    await f.locator(".focus").waitFor();
    assert.equal(await f.locator(".scroll,.quick").count(), 0);
    await f.locator("nav button").nth(1).click();
    await f.locator("article").first().waitFor();
    const top = await f.locator(".toolbar").boundingBox();
    await f.locator(".scroll").evaluate((el) => (el.scrollTop = 320));
    assert.equal(
      await f.locator(".scroll").evaluate((el) => el.scrollTop),
      320,
    );
    assert.deepEqual(await f.locator(".toolbar").boundingBox(), top);
    await f.locator(".search input").fill("物流");
    await f.locator("article .soft").first().click();
    await f.locator("#feedback").waitFor();
    await p.keyboard.press("Escape");
    await p.locator("dialog[open] .close").first().click();
    for (const width of [320, 390]) {
      await p.setViewportSize({ width, height: width === 320 ? 630 : 844 });
      for (let i = 0; i < 3; i++) {
        await p.locator("nav button").nth(i).click();
        assert.equal(
          await p
            .getByRole("button", { name: "新建监测", exact: true })
            .count(),
          1,
        );
        assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
        await p.locator("header .primary").click();
        await p.waitForSelector("#intake");
        await p.keyboard.press("Escape");
      }
    }
    console.log("PASS");
  } finally {
    await b.close();
  }
})();

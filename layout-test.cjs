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
    const checkDetail = async (name, price) => {
      await p.locator("tbody tr").filter({ hasText: name }).click();
      const brief = p.locator(".brief");
      assert.match(await brief.innerText(), price);
      assert.equal(
        await p
          .locator("dialog")
          .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
        true,
      );
      await p.keyboard.press("Escape");
    };
    await checkDetail("中原智行汽车", /16,000\.00/);
    await checkDetail("豫航物流", /8,600\.00/);
    await checkDetail("华辰智造", /264,000\.00/);
    await checkDetail("远川科技", /¥0\.00/);
    await p.getByRole("button", { name: "客户画像" }).click();
    await p.setViewportSize({ width: 1280, height: 540 });
    assert.deepEqual(await p.locator("th").allTextContents(), [
      "客户名称",
      "业务",
      "业务金额",
      "业务开始日期",
      "处理截止日期",
      "紧急度",
      "操作",
    ]);
    const firstRow = p.locator("tbody tr").first();
    assert.deepEqual(
      (await firstRow.locator("td").allTextContents()).slice(2, 6),
      ["¥32,000.00", "2026-12-01", "2026-12-26", "P0 紧急"],
    );
    const fixed = () =>
      p
        .locator("header,.head,.toolbar,th")
        .evaluateAll((nodes) =>
          nodes.map((el) => el.getBoundingClientRect().top),
        );
    const positions = await fixed();
    assert.ok(
      await p.locator(".scroll").evaluate((el) => {
        el.scrollTop = 140;
        return el.scrollTop > 0;
      }),
    );
    assert.deepEqual(await fixed(), positions);
    await p.setViewportSize({ width: 1417, height: 889 });
    await p.getByRole("button", { name: "风险工作台" }).click();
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

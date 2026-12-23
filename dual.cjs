const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: "msedge",
    args: ["--no-proxy-server"],
  });
  try {
    let desk = await b.newPage({ viewport: { width: 1360, height: 940 } }),
      phone = await b.newPage({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      });
    for (let p of [desk, phone]) {
      p.on("pageerror", (e) => console.error(e));
      p.on("console", (e) => console.log(e.text()));
      p.setDefaultTimeout(60000);
    }
    let click = (p, t) => p.getByText(t, { exact: true }).first().click();
    await desk.goto(process.env.LX_TEST_URL);
    await desk.waitForSelector("table");
    await click(desk, "连接手机");
    let link = await desk.locator("#pair[data-url]").getAttribute("data-url");
    assert.equal((await fetch(link.split("#")[0] + "state")).status, 401);
    await phone.goto(link);
    await phone.waitForSelector(".focus");
    await desk.keyboard.press("Escape");
    await click(phone, "新建监测");
    await phone.setInputFiles("#file", "sample.png");
    await phone.waitForSelector("#form");
    console.log(
      await phone.innerText("#preview"),
      await phone.innerText("#source"),
    );
    assert.match(await phone.innerText("#preview"), /12,000/);
    await click(phone, "确认创建监测");
    await desk.waitForSelector('td:has-text("星桥科技")');
    await click(phone, "客户画像");
    await phone
      .locator("article")
      .filter({ hasText: "星桥科技" })
      .getByRole("button", { name: "跟进", exact: true })
      .click();
    await phone.fill("#feedback", "客户同意补充额度");
    await click(phone, "保存跟进");
    await click(desk, "跟进记录");
    await desk.waitForSelector('.record:has-text("客户同意补充额度")');
    await click(desk, "新建监测");
    await desk.setInputFiles("#doc", "voice-test.wav");
    await desk.waitForSelector("#form");
    console.log(
      await desk.inputValue("#raw"),
      await desk.innerText("#preview"),
    );
    assert.match(await desk.innerText("#preview"), /12,000/);
    await desk.keyboard.press("Escape");

    await click(desk, "新建监测");
    await desk.setInputFiles("#doc", "sample.xlsx");
    await desk.waitForSelector("#form");
    console.log(
      await desk.inputValue("#raw"),
      await desk.innerText("#preview"),
    );
    assert.match(await desk.innerText("#preview"), /1,000/);
    await click(desk, "确认创建监测");
    await phone.waitForSelector('article:has-text("蓝星物流")', {
      state: "attached",
    });
    await click(desk, "连接手机");
    await click(desk, "断开手机");
    console.log("PASS");
  } finally {
    await b.close();
  }
})();

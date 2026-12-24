import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5198 },
});
await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1400, height: 1000 },
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  if (process.argv.includes("--offline")) {
    await page.context().setOffline(true);
    await page.goto(pathToFileURL("dist/JCC.html").href);
  } else await page.goto(server.resolvedUrls.local[0]);
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const cell = (p) => page.locator('[data-cell="' + p + '"]');
  await cell(50).waitFor();
  await page.screenshot({
    path: "output/playwright/desktop.png",
    fullPage: true,
  });
  await page.getByLabel(/仅看内置技能/).check();
  assert.equal(await page.locator(".list button").count(), 27);
  await page.getByText("编辑技能估算参数").click();
  await page.getByLabel("魔法基值").fill("150");
  await btn("应用参数").click();
  await page.getByText("手填技能 · 固定基值").waitFor();
  await page.getByText("编辑技能估算参数").click();
  await btn("恢复默认").click();
  await cell(50).locator(".token").dragTo(cell(53));
  assert.match(
    await cell(53)
      .innerText()
      .catch(() => cell(53).textContent()),
    /吉格斯/,
  );
  await btn("3 星").click();
  await page.getByLabel("添加装备").selectOption("巨人腰带");
  await btn("保存").click();
  await page.getByText("已保存到本机").waitFor();
  await btn("清空").click();
  assert(await btn("▶　单局推演").isDisabled());
  await btn("读取").click();
  await cell(53).locator(".token").waitFor();
  await btn("固定基准").click();
  await btn("蓝镜像至红").click();
  await page.getByLabel("批量次数").fill("1000");
  assert(await btn("批量估算").isDisabled());
  await page.getByLabel(/开启实验估算/).check();
  await btn("批量估算").click();
  await page.getByText(/蓝方相对基准变化/).waitFor();
  console.log((await page.locator(".results").innerText()).slice(0, 220));
  await btn("▶　单局推演").click();
  await btn("暂停").click();
  await btn("下一步").click();
  await page.locator(".ranking").waitFor();
  for (
    let i = 0;
    i < 80 && !(await page.locator('[data-effect="spell"]').count());
    i++
  )
    await btn("下一步").click();
  assert(await page.locator('[data-effect="spell"]').count());
  await page.screenshot({ path: "output/playwright/fight.png" });
  await page.getByLabel("战斗特效").uncheck();
  assert.equal(await page.locator("[data-effect]").count(), 0);
  await page.getByLabel("战斗特效").check();
  await page.getByLabel("时间轴").press("End");
  await btn("重播").waitFor();
  await btn("布阵").click();
  await page.setViewportSize({ width: 375, height: 780 });
  await page.screenshot({
    path: "output/playwright/mobile.png",
    fullPage: true,
  });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.getByLabel(/仅看内置技能/).uncheck();
  const search = page.getByPlaceholder("搜索棋子、技能或羁绊");
  await search.fill("滑板少女");
  await page.locator(".list button").click();
  await cell(0).click();
  assert(await btn("▶　单局推演").isDisabled());
  await search.fill("像多米诺被推翻");
  assert.match(await page.locator(".list button").innerText(), /阿卡丽·Ⅱ/);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}

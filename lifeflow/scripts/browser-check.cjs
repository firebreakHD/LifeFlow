const assert = require("node:assert/strict");
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    proxy: process.env.HTTPS_PROXY
      ? { server: process.env.HTTPS_PROXY, bypass: "127.0.0.1,localhost" }
      : undefined,
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  try {
    const player = await browser.newPage({
      ignoreHTTPSErrors: true,
      viewport: { width: 390, height: 844 },
    });
    const partner = await browser.newPage({
      ignoreHTTPSErrors: true,
      viewport: { width: 375, height: 667 },
    });
    const errors = [];
    for (const page of [player, partner])
      page.on("pageerror", (error) => errors.push(error.message));
    const root = process.env.LIFEFLOW_TEST_URL || "http://127.0.0.1:3032/";
    await player.goto(root);
    await player
      .locator("#authCode")
      .fill(process.env.LIFEFLOW_SETUP_CODE || "browser-test-code-123456");
    await player.locator("#username").fill("spieler");
    await player.locator("#password").fill("Browser test password 2026!");
    await player.locator("#authForm button").click();
    await player.getByRole("button", { name: "Einstellungen" }).click();
    await player.locator("#invite").click();
    await player.getByText(/Einladungscode \(einmalig/).waitFor();
    const message = (
      await player.locator("#accountMessage").textContent()
    ).trim();
    const code = message.split("\n").at(-1);
    assert.equal(code.length, 43, message);

    await partner.goto(root);
    await partner.locator("#authSwitch").click();
    await partner.locator("#authCode").fill(code);
    await partner.locator("#username").fill("partner");
    await partner.locator("#password").fill("Browser partner password 2026!");
    await partner.locator("#authForm button").click();
    await partner.locator("#newMission").click();
    await partner.locator("#title").fill("Billa Einkauf");
    await partner.locator("#description").fill("<b>Milch</b>");
    await partner.locator("#searchToggle").click();
    await partner.locator("#searchInput").fill("Polytechnische Schule Wien");
    const first = partner
      .locator("[data-result]")
      .filter({ hasText: /Polytechnische Schule/ })
      .first();
    await first.waitFor({ timeout: 25000 });
    assert.match(await first.textContent(), /Schule \/ Bildung/);
    await first.click();
    assert.equal(await partner.locator("#title").inputValue(), "Billa Einkauf");
    assert.match(
      await partner.locator("#draftSymbol").innerHTML(),
      /m2 9 10-5/,
    );
    await partner.locator("#date").fill("29122026");
    await partner.keyboard.press("Escape");
    await partner.locator("#time").fill("0715");
    await partner.keyboard.press("Escape");
    const submit = partner.locator("#missionForm button[type=submit]");
    for (const [width, height] of [
      [320, 568],
      [375, 667],
      [390, 844],
      [430, 932],
      [844, 390],
      [1200, 820],
    ]) {
      await partner.setViewportSize({ width, height });
      await submit.scrollIntoViewIfNeeded();
      const bounds = await submit.boundingBox();
      assert.ok(
        bounds &&
          bounds.x >= 0 &&
          bounds.x + bounds.width <= width + 1 &&
          bounds.y >= 0 &&
          bounds.y + bounds.height <= height + 1,
        JSON.stringify({ width, height, bounds }),
      );
      assert.equal(
        await partner.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
    }
    await submit.click();
    await partner.getByText("Billa Einkauf", { exact: true }).waitFor();
    assert.match(
      await partner.locator("#sheet .reward").textContent(),
      /Schule \/ Bildung/,
    );
    await player
      .getByRole("button", { name: "Missionen", exact: true })
      .click();
    await player.getByRole("button", { name: /Billa Einkauf/ }).click();
    assert.equal(
      await player.locator("#sheet .sub").last().textContent(),
      "<b>Milch</b>",
    );
    assert.equal(await player.locator("#sheet .sub b").count(), 0);
    await player.locator("#progress").click();
    await player
      .getByRole("button", { name: "Abschließen", exact: true })
      .click();
    await partner
      .getByText(/abgeschlossen · schule/i)
      .waitFor({ timeout: 15000 });
    assert.deepEqual(errors, []);
    console.log(
      "Zwei Browser-Sitzungen, echte Photon-Ortssuche, Symbolübergabe, 6 Viewports, XSS-Darstellung und Live-Synchronisierung erfolgreich.",
    );
    const map = partner.locator("#map.vector-native canvas").first();
    if (await map.count()) {
      const area = await map.boundingBox();
      if (area) {
        const x = area.x + area.width / 2,
          y = area.y + area.height / 2;
        await partner.mouse.move(x, y);
        await partner.mouse.down();
        for (let i = 0; i < 30; i++) {
          await partner.mouse.move(x + i * 2, y + (i % 20));
          await partner.waitForTimeout(70);
        }
        await partner.mouse.up();
        assert.equal(await map.count(), 1);
        console.log(
          "Echte MapLibre-Basiskarte bleibt beim kontinuierlichen Ziehen aktiv.",
        );
      }
    } else
      console.log(
        "Echte MapLibre-Basiskarte im Headless-Test nicht verfügbar.",
      );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

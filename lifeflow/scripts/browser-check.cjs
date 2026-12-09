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
    await player.locator("#invitePanel").waitFor();
    const code = await player.locator("#inviteCode").inputValue();
    assert.equal(code.length, 43);
    await player.locator("#invite").click();
    await player.waitForFunction((previous) => document.querySelector("#inviteCode")?.value !== previous, code);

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
      .locator('[data-tab="list"]')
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
    await partner.getByRole("button", {name: "Meldungen, 2 ungelesen"}).click();
    await partner.locator(".event-accepted").waitFor();
    assert.match(await partner.locator(".event-completed").textContent(), /spieler · Abgeschlossen/);
    assert.ok(await partner.locator(".event-accepted time").getAttribute("datetime"));
    await partner.locator("#markInboxRead").click();
    await partner.getByRole("button", {name: "Meldungen", exact: true}).waitFor();
    await partner.locator("#notificationToggle").click();
    assert.match(await player.locator("#missionCount").textContent(), /\(1\)/);
    await player.getByRole("button", {name: "Einstellungen"}).click();
    await player.locator('[data-role="partner"]').click();
    await player.locator('[data-role="partner"][aria-pressed="true"]').waitFor();
    assert.equal(await player.locator("#invite").isVisible(), true);
    await player.reload();
    await player.locator('[data-tab="list"]').click();
    await player.getByRole("button", { name: /Billa Einkauf/ }).waitFor();
    await player.getByRole("button", { name: "Karte", exact: true }).click();

    await player.locator("#searchToggle").click();
    await player.locator("#searchInput").fill("Kilb Niederösterreich");
    await player.locator("[data-result]").filter({hasText: /Kilb/}).first().click({timeout: 22000});
    await player.locator("#mapstate").filter({hasText: /^Kilb$/}).waitFor({timeout: 22000});
    await player.locator("#filterToggle").click();
    await player.locator("#filterClear").click();
    await player.waitForFunction(() => document.querySelectorAll(".map-pin.poi").length === 0);
    await player.locator("#filterAll").click();
    await player.locator("#filterToggle").click();
    await player.waitForFunction(() => document.querySelectorAll(".map-pin.poi").length > 0);
    const marker = await player.evaluate(() => {
      for (const pin of document.querySelectorAll(".map-pin.poi")) {
        const {x, y, width, height} = pin.getBoundingClientRect();
        const cx = x + width / 2, cy = y + height / 2;
        if (document.elementFromPoint(cx, cy) === pin) return {cx, cy, title: pin.title};
      }
    });
    assert.ok(marker, "Mindestens ein Kartenort liegt über der Kartenfläche");
    await player.mouse.click(marker.cx, marker.cy);
    assert.equal(await player.locator("#sheet h2").textContent(), marker.title);
    const bottom = await player.locator("#nav").boundingBox();
    assert.ok(bottom && Math.abs(bottom.y + bottom.height - 844) <= 1, JSON.stringify(bottom));
    console.log("Rollenwechsel, Anmeldung nach Reload, Ortsname Kilb, Filter, sichtbare anklickbare Kartenmarker und Navigation am unteren Rand erfolgreich.");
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

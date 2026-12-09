const assert = require("node:assert/strict");
const { chromium } = require("playwright");

(async () => {
  const root = process.env.LIFEFLOW_TEST_URL || "http://127.0.0.1:3049/";
  const username = process.env.LIFEFLOW_TEST_USER;
  const password = process.env.LIFEFLOW_TEST_PASSWORD;
  assert.ok(username && password, "Benutzername und Passwort eines Testkontos werden benötigt.");
  const coords = { latitude: 48.2271, longitude: 15.3317, accuracy: 10 };
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    proxy: process.env.HTTPS_PROXY
      ? { server: process.env.HTTPS_PROXY, bypass: "127.0.0.1,localhost" }
      : undefined,
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      isMobile: true, hasTouch: true, ignoreHTTPSErrors: true,
      geolocation: coords, permissions: ["geolocation"],
      viewport: { width: 390, height: 660 },
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/app.js", async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: (await response.text()) +
        "\nglobalThis.lifeFlowTestMap = () => ({vector, userPos});" });
    });
    await page.goto(root);
    await page.locator("#username").fill(username);
    await page.locator("#password").fill(password);
    await page.locator("#authForm button").tap();
    await page.locator("#map.vector-native canvas").waitFor({ timeout: 24000 });
    await page.locator(".map-pin.user").waitFor();
    await page.waitForFunction(({latitude, longitude}) => {
      const center = lifeFlowTestMap().vector.getCenter();
      return Math.abs(center.lat - latitude) < 0.00005 && Math.abs(center.lng - longitude) < 0.00005;
    }, coords);
    assert.equal(await page.locator(".map-pin.user").getAttribute("aria-label"), "Dein Standort");
    await page.waitForFunction(() => document.querySelectorAll(".map-pin.poi").length > 5);

    const cdp = await page.context().newCDPSession(page);
    const touch = (type, points) => cdp.send("Input.dispatchTouchEvent", {
      type, touchPoints: points.map(([x, y], id) => ({x, y, id})),
    });
    const camera = () => page.evaluate(() => {
      const map = lifeFlowTestMap().vector;
      const {lat, lng} = map.getCenter();
      return {lat, lng, zoom: map.getZoom(), pageScale: visualViewport.scale};
    });
    const allPins = () => page.locator(".map-pin.poi").evaluateAll((pins) =>
      pins.map((pin) => pin.dataset.marker));
    const area = await page.locator("#map").boundingBox();
    assert.ok(area);
    const center = [Math.round(area.x + area.width / 2), Math.round(area.y + area.height / 2)];
    const original = await camera();
    const before = await allPins();
    // Start the drag directly on an icon. Its hit area must still pass drags to MapLibre.
    const marker = await page.evaluate(() => {
      const area = document.querySelector("#map").getBoundingClientRect();
      const pins = [...document.querySelectorAll(".map-pin.poi")];
      return pins.map((pin) => {
        const {x, y, width, height} = pin.getBoundingClientRect();
        const cx = x + width / 2, cy = y + height / 2;
        return cx > area.left + 130 && cx < area.right - 45 &&
          cy > area.top + 55 && cy < area.bottom - 45 &&
          document.elementFromPoint(cx, cy) === pin ? [Math.round(cx), Math.round(cy)] : null;
      }).find(Boolean);
    });
    assert.ok(marker, "Mindestens ein Kartenmarker ist antippbar");
    await touch("touchStart", [marker]);
    for (let distance = 10; distance <= 125; distance += 5) {
      await touch("touchMove", [[marker[0] - distance, marker[1]]]);
    }
    const during = await camera();
    const inMotion = await allPins();
    assert.ok(Math.abs(during.lng - original.lng) > 0.0001, JSON.stringify({original, during}));
    assert.ok(inMotion.some((id) => !before.includes(id)), "Beim Ziehen kommen Symbole am Rand hinzu");
    assert.ok(before.some((id) => !inMotion.includes(id)), "Beim Ziehen verschwinden Symbole am Rand");
    assert.ok(before.some((id) => inMotion.includes(id)), "Sichtbare Symbole bleiben beim Ziehen erhalten");
    await touch("touchEnd", []);
    await new Promise((resolve) => setTimeout(resolve, 750));

    const zoomBefore = (await camera()).zoom;
    await touch("touchStart", [[center[0] - 33, center[1] - 48], [center[0] + 33, center[1] - 48]]);
    for (let offset = 38; offset <= 94; offset += 7) {
      await touch("touchMove", [[center[0] - offset, center[1] - 48], [center[0] + offset, center[1] - 48]]);
    }
    await touch("touchEnd", []);
    await page.waitForFunction((previous) => lifeFlowTestMap().vector.getZoom() > previous + 0.3, zoomBefore);
    assert.equal((await camera()).pageScale, 1);

    await page.locator("#filterToggle").tap();
    assert.equal(await page.locator('[data-filter="pharmacy"], [data-filter="coffee"], [data-filter="park"]').count(), 0);
    assert.match(await page.locator('[data-filter="food"]').textContent(), /Café.*Bäckerei/);
    await page.locator("#filterToggle").tap();
    await page.getByRole("button", { name: "Einstellungen" }).tap();
    const panel = page.locator("#page .panel-viewport");
    const pageBox = await panel.boundingBox();
    const y = Math.round(pageBox.y + 110);
    await touch("touchStart", [[118, y], [195, y]]);
    await touch("touchMove", [[43, y + 32], [272, y - 25]]);
    await touch("touchEnd", []);
    await touch("touchStart", [[182, y + 150]]);
    await touch("touchMove", [[182, y + 40]]);
    await touch("touchEnd", []);
    await page.mouse.move(170, y);
    await page.mouse.wheel(0, 300);
    assert.equal(await panel.evaluate((element) => element.scrollTop), 0);
    assert.equal(await page.evaluate(() => visualViewport.scale), 1);
    const next = page.locator("#page").getByRole("button", { name: "Nächster Abschnitt" });
    if (await next.isVisible()) {
      await next.click();
      await page.waitForFunction(() => document.querySelector("#page .panel-viewport").scrollTop > 0);
    }

    assert.deepEqual(errors, []);
    console.log("Mobiles GPS beim Start, Ziehen auf einem Symbol, Nachladen und Ausblenden am Rand, Karten-Pinch, feste Oberfläche und zusammengefasste Filter geprüft.");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

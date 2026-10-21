import { expect, test } from "@playwright/test";

test.use({ javaScriptEnabled: false });

test("the branded SVG, multi-size ICO, and touch icon are delivered without JavaScript", async ({ page, request }) => {
  let headerPath: string | null = null;
  for (const route of ["/", "/blog/"]) {
    await page.goto(route);
    if (route === "/") headerPath = await page.getByRole("link", { name: "Sethvin Nanayakkara — home" }).locator("svg path").getAttribute("d");
    await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute("href", /^\/icon\.svg\?/);
    await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute("sizes", "any");
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("sizes", "180x180");
  }

  const svgUrl = await page.locator('link[rel="icon"][type="image/svg+xml"]').getAttribute("href");
  const svg = await request.get(svgUrl!);
  expect(svg.ok()).toBe(true);
  expect(svg.headers()["content-type"]).toContain("image/svg+xml");
  const source = await svg.text();
  expect(source).toContain("Sethvin Nanayakkara — monogram");
  expect(headerPath).toBeTruthy();
  expect(source).toContain(`d="${headerPath}"`);
  expect(source).not.toMatch(/<script|<animate|<foreignObject/);
  expect(Buffer.byteLength(source)).toBeLessThan(4096);

  const favicon = await request.get("/favicon.ico");
  expect(favicon.ok()).toBe(true);
  expect(favicon.headers()["content-type"]).toMatch(/image\/(x-icon|vnd\.microsoft\.icon)/);
  const ico = await favicon.body();
  expect(ico.readUInt16LE(0)).toBe(0);
  expect(ico.readUInt16LE(2)).toBe(1);
  expect(ico.readUInt16LE(4)).toBe(4);
  const sizes = [16, 32, 48, 64];
  for (let index = 0; index < sizes.length; index++) {
    const entry = 6 + index * 16;
    expect([ico[entry], ico[entry + 1]]).toEqual([sizes[index], sizes[index]]);
    expect(ico.readUInt16LE(entry + 6)).toBe(32);
    const length = ico.readUInt32LE(entry + 8);
    const offset = ico.readUInt32LE(entry + 12);
    expect(offset + length).toBeLessThanOrEqual(ico.length);
    const bitmap = ico.subarray(offset, offset + length);
    expect(bitmap.readUInt32LE(0)).toBe(40);
    expect([bitmap.readInt32LE(4), bitmap.readInt32LE(8)]).toEqual([sizes[index], sizes[index] * 2]);
    expect(bitmap.readUInt16LE(14)).toBe(32);
    expect(bitmap.length).toBe(40 + sizes[index] ** 2 * 4 + Math.ceil(sizes[index] / 32) * 4 * sizes[index]);
  }

  const appleUrl = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  const apple = await request.get(appleUrl!);
  expect(apple.ok()).toBe(true);
  expect(apple.headers()["content-type"]).toContain("image/png");
  const png = await apple.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([180, 180]);
  expect(png[25]).toBe(2);
});

test("the header monogram decodes at tab sizes on light and dark backgrounds", async ({ page, request }) => {
  const favicon = await request.get("/favicon.ico");
  expect(favicon.ok()).toBe(true);
  const icoSource = `data:image/x-icon;base64,${(await favicon.body()).toString("base64")}`;
  await page.setViewportSize({ width: 720, height: 330 });
  await page.route("**/__icon-preview", (route) => route.fulfill({ contentType: "text/html", body: `
    <!doctype html><html lang="en"><head><meta charset="utf-8"><title>Monogram icon verification</title>
    <style>
      * { box-sizing: border-box; }
      body { margin: 0; font: 13px system-ui, sans-serif; }
      section { display: flex; align-items: center; gap: 36px; height: 165px; padding: 24px 32px; background: #f2f3ee; color: #35483f; }
      section + section { background: #26313e; color: #e0e6ee; }
      h2 { width: 76px; margin: 0; font-size: 13px; font-weight: 500; }
      figure { margin: 0; display: grid; justify-items: center; align-content: center; gap: 12px; }
      figcaption { font-size: 11px; }
    </style>
    </head><body>${["Light", "Dark"].map((theme) => `
      <section>
        <h2>${theme}</h2>
        ${[16, 32, 48, 80].map((size) => `<figure><img src="/icon.svg" width="${size}" height="${size}" alt="${theme} SVG at ${size}px"><figcaption>${size}px</figcaption></figure>`).join("")}
        <figure><img src="${icoSource}" width="32" height="32" alt="${theme} legacy icon"><figcaption>ICO</figcaption></figure>
      </section>
    `).join("")}</body></html>
  ` }));
  await page.goto("/__icon-preview");
  await expect(page.locator("section")).toHaveCount(2);
  await expect(page.locator("img")).toHaveCount(10);
  await expect.poll(() => page.locator("img").evaluateAll((images) =>
    images.every((image) => image.complete && image.naturalWidth > 0)
  )).toBe(true);
  await page.screenshot({ path: test.info().outputPath("monogram-icon-light-dark.png") });
});

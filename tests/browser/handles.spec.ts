/**
 * Dragging the body and its knobs, with real pointers and keys.
 *
 * The knobs sit above the body and share a few pixels with it, so which one a
 * press lands on is decided by layout, z-order and hit areas together. Only a
 * browser puts all three in play.
 */
import { expect, type Page, test } from "@playwright/test";
import { openPausedScreen } from "./pausedSim.js";

type Point = { x: number; y: number };

/** What the handles write, in metres and degrees. */
type Body = { x: number; y: number; diameter: number; angle: number; focalRadius: number; thickness: number };

test.use({ viewport: { width: 1280, height: 800 } });

/** Sets the named FluidModel Properties, then reports the body. */
function body(page: Page, settings: Record<string, string | number | Point> = {}): Promise<Body> {
  return page.evaluate((values) => {
    // biome-ignore lint/suspicious/noExplicitAny: reaches into the running sim, whose globals are untyped
    const model = (window as any).phet.joist.sim.selectedScreenProperty.value.model.fluid;
    for (const [name, value] of Object.entries(values)) {
      const property = model[name];
      property.value = typeof value === "object" ? property.value.copy().setXY(value.x, value.y) : value;
    }
    return {
      x: model.obstacleCenterProperty.value.x,
      y: model.obstacleCenterProperty.value.y,
      diameter: model.obstacleDiameterProperty.value,
      angle: model.angleOfAttackProperty.value,
      focalRadius: model.obstacleFocalRadiusProperty.value,
      thickness: model.airfoilThicknessProperty.value,
    };
  }, settings);
}

/** Page pixels of a point in channel metres. */
function toPage(page: Page, point: Point): Promise<Point> {
  return page.evaluate(({ x, y }) => {
    // biome-ignore lint/suspicious/noExplicitAny: as above
    const view = (window as any).phet.joist.sim.selectedScreenProperty.value.view;
    const field = view.fluidFieldNode;
    const position = field.modelViewTransform.modelToViewPosition(
      field.modelViewTransform.matrix.translation.setXY(x, y),
    );
    const global = field.localToGlobalPoint(position);
    return { x: global.x, y: global.y };
  }, point);
}

async function drag(page: Page, from: Point, by: Point): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let step = 1; step <= 5; step++) {
    await page.mouse.move(from.x + (by.x * step) / 5, from.y + (by.y * step) / 5);
  }
  await page.mouse.up();
}

const SMALLEST = 0.05;
const DEFAULT = 0.15;
const SLIMMEST = 0.95;

for (const [screen, shape] of [
  ["intro", "cylinder"],
  ["lab", "ellipse"],
  ["lab", "plate"],
  ["lab", "airfoil"],
] as const) {
  test(`dragging the middle of the ${shape} moves it and changes nothing else`, async ({ page }) => {
    test.skip(!(await openPausedScreen(page, screen)), "no WebGPU adapter available");

    for (const diameter of [SMALLEST, DEFAULT]) {
      for (const flat of [false, true]) {
        for (const angle of [0, 40]) {
          const before = await body(page, {
            obstacleShapeProperty: shape,
            obstacleDiameterProperty: diameter,
            obstacleCenterProperty: { x: 0.5, y: 0.5 },
            angleOfAttackProperty: angle,
            obstacleFocalRadiusProperty: flat ? (SLIMMEST * diameter) / 2 : 0,
            airfoilThicknessProperty: flat ? 0.04 : 0.12,
          });
          const centre = await toPage(page, before);
          // A little off centre too: nobody presses the exact middle.
          for (const offset of [
            { x: 0, y: 0 },
            { x: -8, y: 0 },
            { x: 0, y: -8 },
          ]) {
            await body(page, { obstacleCenterProperty: { x: 0.5, y: 0.5 } });
            await drag(page, { x: centre.x + offset.x, y: centre.y + offset.y }, { x: 40, y: 20 });
            const after = await body(page);
            const where = `D = ${diameter}, flat: ${flat}, ${angle}°, pressed at ${offset.x}, ${offset.y}`;
            expect(after.x, where).toBeGreaterThan(before.x + 0.05);
            expect(after.y, where).toBeLessThan(before.y - 0.02);
            expect({ ...after, x: 0, y: 0 }, where).toEqual({ ...before, x: 0, y: 0 });
          }
        }
      }
    }
  });
}

test("the size knob resizes the smallest body smoothly, without a jump", async ({ page }) => {
  test.skip(!(await openPausedScreen(page, "intro")), "no WebGPU adapter available");
  await body(page, { obstacleDiameterProperty: SMALLEST, angleOfAttackProperty: 0 });
  const centre = await toPage(page, { x: 0.5, y: 0.5 });
  const edge = await toPage(page, { x: 0.6, y: 0.5 });
  const pixelsPerMetre = (edge.x - centre.x) / 0.1;
  const viewScale = pixelsPerMetre / 350;
  // The knob stands KNOB_MIN_OFFSET_PX = 26 off the centre here.
  await drag(page, { x: centre.x - 26 * viewScale, y: centre.y }, { x: -0.05 * pixelsPerMetre, y: 0 });
  const after = await body(page);
  expect(after.diameter).toBeCloseTo(SMALLEST + 0.1, 2);
  expect(after.x).toBe(0.5);
});

test("an airfoil stops at broadside instead of flipping end for end", async ({ page }) => {
  test.skip(!(await openPausedScreen(page, "lab")), "no WebGPU adapter available");
  await body(page, { obstacleShapeProperty: "airfoil", angleOfAttackProperty: 85 });
  await page
    .locator('div[tabindex="0"]')
    .filter({ hasText: /^Obstacle size and angle$/ })
    .focus();
  for (let press = 0; press < 10; press++) {
    await page.keyboard.press("ArrowLeft");
  }
  expect((await body(page)).angle).toBe(90);

  // By pointer: from straight up, round past the top toward the tail.
  const centre = await toPage(page, { x: 0.5, y: 0.5 });
  const edge = await toPage(page, { x: 0.575, y: 0.5 });
  const radius = edge.x - centre.x;
  await drag(page, { x: centre.x, y: centre.y - radius }, { x: radius, y: radius / 2 });
  expect((await body(page)).angle).toBe(90);
});

test("the cylinder's knob is a size control only", async ({ page }) => {
  test.skip(!(await openPausedScreen(page, "intro")), "no WebGPU adapter available");
  const before = await body(page);
  const knob = page.locator('div[tabindex="0"]').filter({ hasText: /^Obstacle size$/ });
  await knob.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");
  expect(await body(page)).toEqual(before);
  await page.keyboard.press("ArrowUp");
  expect((await body(page)).diameter).toBeGreaterThan(before.diameter);
  await expect(page.getByText(/tilt/i)).toHaveCount(0);
});

/** Matches a slider's value text. SceneryStack pads it with a space so a repeated value is read again. */
function spoken(text: string): RegExp {
  return new RegExp(`^${text.replaceAll(".", "\\.")}\\s*$`);
}

test("sliders and the measuring tape speak their readings, with units", async ({ page }) => {
  await openPausedScreen(page, "lab", "fr");
  const viscosity = page.getByRole("slider", { name: "Viscosité" });
  await expect(viscosity).toHaveAttribute("aria-valuetext", spoken("0.00100 m²/s"));
  await viscosity.press("ArrowRight");
  await expect(viscosity).toHaveAttribute("aria-valuetext", spoken("0.00126 m²/s"));
  await expect(page.getByRole("slider", { name: "Vitesse d'écoulement" })).toHaveAttribute(
    "aria-valuetext",
    spoken("0.60 m/s"),
  );

  await page.getByRole("button", { name: "Ruban à mesurer", exact: true }).press("Enter");
  await expect(page.locator('[role="application"][aria-label="Ruban à mesurer"]')).toBeVisible();
  const tip = page.locator('[role="application"][aria-label="Extrémité du ruban à mesurer"]');
  await expect(page.getByText("Le ruban indique 0.63 mètres.")).toHaveCount(1);
  await tip.focus();
  await page.keyboard.down("ArrowRight");
  await expect(page.getByText("Le ruban indique 0.63 mètres.")).toHaveCount(0);
  await page.keyboard.up("ArrowRight");
  await expect(page.locator("[aria-live]").getByText(/Le ruban indique/)).toHaveCount(1);
});

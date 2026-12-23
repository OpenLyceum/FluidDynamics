/** The field announces a startup failure even when a GPU device was acquired. */
import { expect, test } from "@playwright/test";

test("shows the unavailable message when the acquired device has no canvas context", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "gpu", {
      value: {
        requestAdapter: async () => ({
          requestDevice: async () => ({ lost: new Promise<GPUDeviceLostInfo>(() => undefined) }),
        }),
      },
    });
    const canvasPrototype = HTMLCanvasElement.prototype;
    canvasPrototype.getContext = new Proxy(canvasPrototype.getContext, {
      apply: (getContext, canvas, args) => (args[0] === "webgpu" ? null : Reflect.apply(getContext, canvas, args)),
    });
  });

  await page.goto("/?screens=1&locale=en");
  // Once in the message where the field would be, once as the screen summary's
  // current details.
  await expect(
    page
      .getByText("The graphics device could not be started, so the flow cannot be computed.", { exact: true })
      .filter({ visible: true }),
  ).toHaveCount(2);

  // Nothing may still describe a flow, or offer to stir it.
  await expect(page.getByText(/sheds vortices|Reynolds number is about/)).toHaveCount(0);
  const field = page.locator('div[tabindex="0"]').filter({ hasText: /^Fluid channel$/ });
  await expect(field).toBeHidden();
  await expect(page.getByText(/use the arrow keys, to push the fluid/)).toBeHidden();
});

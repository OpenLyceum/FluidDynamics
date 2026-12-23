/**
 * Tests for the arithmetic of dragging the obstacle's knobs.
 */

import { Vector2 } from "scenerystack/dot";
import { describe, expect, it } from "vitest";
import { FluidModel } from "../src/common/model/FluidModel.js";
import { polarDragAt, startPolarDrag } from "../src/common/model/ObstacleDrag.js";

const CENTRE = new Vector2(0.5, 0.5);

describe("polar knob drag", () => {
  it("changes nothing until the pointer moves, wherever on the knob it was pressed", () => {
    const pointer = new Vector2(0.38, 0.53);
    const { length, angleDeg } = polarDragAt(startPolarDrag(CENTRE, pointer, 0.025, 8), pointer);
    expect(length).toBeCloseTo(0.025, 12);
    expect(angleDeg).toBeCloseTo(8, 10);
  });

  it("follows the pointer one for one in length, and against it in angle", () => {
    const drag = startPolarDrag(CENTRE, new Vector2(0.4, 0.5), 0.075, 0);
    expect(polarDragAt(drag, new Vector2(0.35, 0.5)).length).toBeCloseTo(0.125, 12);
    // From the left of the body up and over: the leading edge rises, α grows.
    expect(polarDragAt(drag, new Vector2(0.5, 0.6)).angleDeg - 360).toBeCloseTo(90 - 360, 10);
  });

  it("does not run away when growing the body beside the inlet pushes its centre along", () => {
    const model = new FluidModel();
    model.obstacleCenterProperty.value = new Vector2(0.25, 0.5);
    model.angleOfAttackProperty.value = 0;
    const drag = startPolarDrag(model.obstacleCenterProperty.value, new Vector2(0.175, 0.5), 0.075, 0);

    const diameters: number[] = [];
    for (let i = 0; i < 20; i++) {
      // Half a pixel of tremor around one spot.
      const { length } = polarDragAt(drag, new Vector2(0.05 + (i % 2) * 0.0015, 0.5));
      model.obstacleDiameterProperty.value = 2 * length;
      diameters.push(model.obstacleDiameterProperty.value);
    }
    expect(model.obstacleCenterProperty.value.x, "the wall did push the body").toBeGreaterThan(0.25);
    expect(Math.max(...diameters) - Math.min(...diameters)).toBeLessThan(0.0031);
    model.dispose();
  });
});

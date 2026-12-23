/**
 * Tests for the viscosity slider's logarithmic track and its readout.
 */

import { NumberProperty } from "scenerystack/axon";
import { describe, expect, it } from "vitest";
import { computeReynoldsNumber } from "../src/common/model/FlowRegime.js";
import { formatViscosity, logarithmicTrack } from "../src/common/view/sliderTracks.js";
import {
  FLOW_SPEED_DEFAULT,
  OBSTACLE_DIAMETER_DEFAULT,
  RE_SHEDDING_ONSET,
  VISCOSITY_DEFAULT,
  VISCOSITY_KEYBOARD_STEPS_DECADES,
  VISCOSITY_RANGE,
} from "../src/FluidDynamicsConstants.js";

describe("the viscosity track", () => {
  it("follows the viscosity and writes it back, ends included", () => {
    const viscosityProperty = new NumberProperty(VISCOSITY_DEFAULT, { range: VISCOSITY_RANGE });
    const track = logarithmicTrack(viscosityProperty, VISCOSITY_RANGE);
    expect(track.property.value).toBeCloseTo(-3, 12);

    for (const end of ["min", "max"] as const) {
      track.property.value = track.range[end];
      expect(viscosityProperty.value).toBeCloseTo(VISCOSITY_RANGE[end], 12);
    }

    viscosityProperty.reset();
    expect(track.property.value).toBeCloseTo(-3, 12);
    track.dispose?.();
    expect(viscosityProperty.hasListeners()).toBe(false);
  });

  it("crosses the shedding threshold in several arrow presses, not one", () => {
    let presses = 0;
    let viscosity: number = VISCOSITY_DEFAULT;
    while (computeReynoldsNumber(FLOW_SPEED_DEFAULT, OBSTACLE_DIAMETER_DEFAULT, viscosity) > RE_SHEDDING_ONSET) {
      viscosity *= 10 ** VISCOSITY_KEYBOARD_STEPS_DECADES.normal;
      presses++;
    }
    expect(presses).toBeGreaterThanOrEqual(3);
  });
});

describe("formatViscosity", () => {
  it("shows three significant figures across the range", () => {
    expect([VISCOSITY_RANGE.min, 1e-3, 0.0126, VISCOSITY_RANGE.max].map(formatViscosity)).toEqual([
      "0.000300",
      "0.00100",
      "0.0126",
      "0.100",
    ]);
  });

  it("changes with every keyboard step, even the finest", () => {
    const factor = 10 ** VISCOSITY_KEYBOARD_STEPS_DECADES.shift;
    for (let viscosity = VISCOSITY_RANGE.min; viscosity * factor < VISCOSITY_RANGE.max; viscosity *= factor) {
      expect(formatViscosity(viscosity * factor)).not.toBe(formatViscosity(viscosity));
    }
  });
});

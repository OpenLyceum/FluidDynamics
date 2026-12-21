/**
 * timeSpeeds.test.ts
 *
 * FluidDynamics runs TimeModel with its own speed multipliers (TIME_SPEED_MULTIPLIERS).
 * The generic TimeModel behaviour is covered by the template-owned TimeModel.test.ts.
 */

import { TimeSpeed } from "scenerystack/scenery-phet";
import { describe, expect, it } from "vitest";
import { TimeModel } from "../src/common/TimeModel.js";
import { TIME_SPEED_MULTIPLIERS } from "../src/FluidDynamicsConstants.js";

const speed = (timeSpeed: TimeSpeed): number => TIME_SPEED_MULTIPLIERS.get(timeSpeed) ?? 1;
const fluidTimer = (): TimeModel =>
  new TimeModel({ initiallyPlaying: true, timeSpeedMultipliers: TIME_SPEED_MULTIPLIERS });

describe("FluidDynamics time speeds", () => {
  it("scales elapsed time by the playback speed while playing", () => {
    const model = fluidTimer();

    model.timeSpeedProperty.value = TimeSpeed.SLOW;
    model.step(1);
    expect(model.timeProperty.value).toBeCloseTo(speed(TimeSpeed.SLOW));

    model.timeSpeedProperty.value = TimeSpeed.FAST;
    model.step(1);
    expect(model.timeProperty.value).toBeCloseTo(speed(TimeSpeed.SLOW) + speed(TimeSpeed.FAST));

    model.dispose();
  });

  it("does not advance while paused, at any speed", () => {
    const model = new TimeModel({ timeSpeedMultipliers: TIME_SPEED_MULTIPLIERS });
    model.timeSpeedProperty.value = TimeSpeed.FAST;
    model.step(1);
    expect(model.timeProperty.value).toBe(0);
    model.dispose();
  });

  it("reset() restores Normal speed", () => {
    const model = fluidTimer();
    model.timeSpeedProperty.value = TimeSpeed.SLOW;
    model.reset();
    expect(model.timeSpeedProperty.value).toBe(TimeSpeed.NORMAL);
    model.dispose();
  });
});

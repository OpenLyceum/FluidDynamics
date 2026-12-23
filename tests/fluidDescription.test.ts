/**
 * What the screen says about the flow, in words: the readout under the field and
 * the live description screen readers get. Both must stop at what the model
 * actually knows — see FlowRegime.ts for which bodies have a regime.
 */

import { Property } from "scenerystack/axon";
import { Text } from "scenerystack/scenery";
import { describe, expect, it } from "vitest";
import type { GpuUnavailableReason } from "../src/common/gpu/webgpuSupport.js";
import { FluidModel } from "../src/common/model/FluidModel.js";
import type { ObstacleShape } from "../src/common/model/ObstacleShape.js";
import { FlowReadoutNode } from "../src/common/view/FlowReadoutNode.js";
import { createFluidDescriptionProperty } from "../src/common/view/fluidDescription.js";
import strings from "../src/i18n/strings_en.json";

const REGIME_WORDS = [...Object.values(strings.a11y.fluid.wakePhrases), ...Object.values(strings.regimes)];

function describeFlow(shape: ObstacleShape, focalRadius = 0): { spoken: string; shown: string[] } {
  const model = new FluidModel({ initialObstacleShape: shape });
  model.obstacleFocalRadiusProperty.value = focalRadius;
  const reasonProperty = new Property<GpuUnavailableReason | null>(null);
  const descriptionProperty = createFluidDescriptionProperty(model, reasonProperty);
  const readout = new FlowReadoutNode(model);

  const spoken = descriptionProperty.value;
  const shown = readout.children
    .filter((child): child is Text => child instanceof Text && child.visible)
    .map((text) => text.string);

  readout.dispose();
  descriptionProperty.dispose();
  reasonProperty.dispose();
  model.dispose();
  return { spoken, shown };
}

describe("describing the flow", () => {
  it("names the regime for a cylinder, and for an ellipse that is a disk", () => {
    for (const shape of ["cylinder", "ellipse"] as const) {
      const { spoken, shown } = describeFlow(shape);
      expect(spoken).toContain("The Reynolds number is about 90, so the wake sheds vortices.");
      expect(shown).toEqual(["Re ≈ 90", "Vortex shedding"]);
    }
  });

  it("gives the Reynolds number but no regime for every other body", () => {
    for (const [shape, focalRadius] of [
      ["plate", 0],
      ["airfoil", 0],
      ["ellipse", 0.05],
    ] as const) {
      const { spoken, shown } = describeFlow(shape, focalRadius);
      expect(shown, shape).toEqual(["Re ≈ 90"]);
      expect(spoken, shape).toContain("is about 90");
      for (const words of REGIME_WORDS) {
        expect(spoken, shape).not.toContain(words);
      }
    }
  });

  it("calls an empty channel uniform, with no Reynolds number", () => {
    const { spoken, shown } = describeFlow("none");
    expect(shown).toEqual(["Uniform flow"]);
    expect(spoken).toContain("uniform");
    expect(spoken).not.toContain("Reynolds");
  });

  it("gives the reason instead when the flow is not being computed", () => {
    const model = new FluidModel();
    const reasonProperty = new Property<GpuUnavailableReason | null>("noAdapter");
    const descriptionProperty = createFluidDescriptionProperty(model, reasonProperty);
    expect(descriptionProperty.value).toBe(strings.webgpu.noAdapter);
    reasonProperty.value = null;
    expect(descriptionProperty.value).toContain("Fluid flows");
    descriptionProperty.dispose();
    reasonProperty.dispose();
    model.dispose();
  });
});

/**
 * LabScreenView.ts
 *
 * The Lab screen: the same solver, with every parameter exposed.
 *
 * Differs from the Intro screen only in `showFullControls`, which adds the
 * viscosity, obstacle size, angle-of-attack, vortex-detail and dye-persistence sliders,
 * the obstacle shape, visualization and grid pickers, and a draggable obstacle.
 */

import { Property } from "scenerystack/axon";
import { combineOptions } from "scenerystack/phet-core";
import type { ScreenViewOptions } from "scenerystack/sim";
import type { GpuUnavailableReason } from "../../common/gpu/webgpuSupport.js";
import { FluidScreenView, type FluidScreenViewOptions } from "../../common/view/FluidScreenView.js";
import { createFluidDescriptionProperty } from "../../common/view/fluidDescription.js";
import type { LabModel } from "../model/LabModel.js";
import { LabScreenSummaryContent } from "./LabScreenSummaryContent.js";

export type LabScreenViewOptions = ScreenViewOptions;

export class LabScreenView extends FluidScreenView {
  public constructor(model: LabModel, providedOptions?: LabScreenViewOptions) {
    // Null until the field finds out that it cannot run. Created here because the
    // description below needs it, and FluidScreenView disposes both.
    const gpuUnavailableReasonProperty = new Property<GpuUnavailableReason | null>(null);

    const descriptionProperty = createFluidDescriptionProperty(model.fluid, gpuUnavailableReasonProperty);

    // combineOptions rather than optionize: this class adds no options of its
    // own, it only supplies defaults for the base class's.
    const options = combineOptions<FluidScreenViewOptions>(
      {
        screenSummaryContent: new LabScreenSummaryContent(descriptionProperty),
        showFullControls: true,
      },
      providedOptions,
    );

    super(model.fluid, model.timer, descriptionProperty, gpuUnavailableReasonProperty, options);
  }
}

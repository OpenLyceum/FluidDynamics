/**
 * FlowReadoutNode.ts
 *
 * The Reynolds number and the regime it puts the flow in.
 *
 * This is the sim's thesis in one line. The learner moves a slider that changes
 * a speed or a viscosity; what actually decides whether the wake is smooth or
 * sheds vortices is the single dimensionless combination of speed, size and
 * viscosity — so that combination is shown next to the flow it produces, and
 * named.
 *
 * The regime is named only for a round body, the one the thresholds are for; any
 * other body shows Re alone. With no body there is no Re either, and the label
 * says the flow is uniform. fluidDescription.ts makes the same distinctions for
 * screen readers.
 */

import { DerivedProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { roundSymmetric, toFixed } from "scenerystack/dot";
import { type EmptySelfOptions, optionize } from "scenerystack/phet-core";
import { StringUtils } from "scenerystack/phetcommon";
import { HBox, type HBoxOptions, Text } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import FluidDynamicsColors from "../../FluidDynamicsColors.js";
import { READOUT_FONT_SIZE } from "../../FluidDynamicsConstants.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { FlowRegime } from "../model/FlowRegime.js";
import type { FluidModel } from "../model/FluidModel.js";

export type FlowReadoutNodeOptions = HBoxOptions;

export class FlowReadoutNode extends HBox {
  private readonly disposeFlowReadoutNode: () => void;

  public constructor(model: FluidModel, providedOptions?: FlowReadoutNodeOptions) {
    const strings = StringManager.getInstance().getFluidStrings();

    const reynoldsStringProperty = new DerivedProperty(
      [model.reynoldsNumberProperty, strings.controls.reynoldsPatternStringProperty],
      (reynolds, pattern) => StringUtils.fillIn(pattern, { value: formatReynolds(reynolds) }),
    );

    const regimeStringProperty = createRegimeStringProperty(model);
    const hasObstacleProperty = DerivedProperty.valueNotEqualsConstant(model.obstacleShapeProperty, "none");
    const hasRegimeProperty = new DerivedProperty([regimeStringProperty], (regime) => regime.length > 0);

    const reynoldsText = new Text(reynoldsStringProperty, {
      font: new PhetFont({ size: READOUT_FONT_SIZE, weight: "bold" }),
      fill: FluidDynamicsColors.textColorProperty,
      visibleProperty: hasObstacleProperty,
    });
    const regimeText = new Text(regimeStringProperty, {
      font: new PhetFont(READOUT_FONT_SIZE),
      fill: FluidDynamicsColors.accentColorProperty,
      visibleProperty: hasRegimeProperty,
    });

    const options = optionize<FlowReadoutNodeOptions, EmptySelfOptions, HBoxOptions>()(
      { children: [reynoldsText, regimeText], spacing: 16, align: "center" },
      providedOptions,
    );
    super(options);

    this.disposeFlowReadoutNode = () => {
      regimeText.dispose();
      reynoldsText.dispose();
      hasRegimeProperty.dispose();
      hasObstacleProperty.dispose();
      regimeStringProperty.dispose();
      reynoldsStringProperty.dispose();
    };
  }

  public override dispose(): void {
    this.disposeFlowReadoutNode();
    super.dispose();
  }
}

/**
 * The localized name of the current regime: empty where none can be named, and
 * "uniform flow" where there is no body.
 */
function createRegimeStringProperty(model: FluidModel): TReadOnlyProperty<string> {
  const regimes = StringManager.getInstance().getFluidStrings().regimes;

  // Written out rather than looked up by key, so a new regime fails to compile
  // until it has a label.
  const labels: Record<FlowRegime, TReadOnlyProperty<string>> = {
    creeping: regimes.creepingStringProperty,
    steadyWake: regimes.steadyWakeStringProperty,
    vortexShedding: regimes.vortexSheddingStringProperty,
    turbulent: regimes.turbulentStringProperty,
  };

  return DerivedProperty.deriveAny(
    [
      model.obstacleShapeProperty,
      model.flowRegimeProperty,
      regimes.uniformStringProperty,
      regimes.creepingStringProperty,
      regimes.steadyWakeStringProperty,
      regimes.vortexSheddingStringProperty,
      regimes.turbulentStringProperty,
    ],
    () => {
      if (model.obstacleShapeProperty.value === "none") {
        return regimes.uniformStringProperty.value;
      }
      const regime = model.flowRegimeProperty.value;
      return regime === null ? "" : labels[regime].value;
    },
  );
}

/**
 * Formats a Reynolds number for display.
 *
 * Reynolds numbers here span four orders of magnitude, so a fixed number of
 * decimals is wrong at one end or the other: below 10 the interesting digit is
 * after the point, and above 100 no digit after the point means anything.
 */
export function formatReynolds(reynolds: number): string {
  if (!Number.isFinite(reynolds)) {
    return "∞";
  }
  if (reynolds < 10) {
    return toFixed(reynolds, 1);
  }
  if (reynolds < 1000) {
    return roundSymmetric(reynolds).toString();
  }
  // Round to two significant figures, so 4237 reads as 4200 rather than
  // implying a precision the model does not have.
  const magnitude = 10 ** (Math.floor(Math.log10(reynolds)) - 1);
  return (roundSymmetric(reynolds / magnitude) * magnitude).toString();
}

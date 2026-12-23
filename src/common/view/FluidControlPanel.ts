/**
 * FluidControlPanel.ts
 *
 * The control panel, shared by both screens.
 *
 * Which controls appear is an option rather than a subclass: the Intro and Lab
 * screens run the identical solver over the identical FluidModel, and differ
 * only in how much of it they expose. Intro shows flow speed alone, so the one
 * relationship it is about — speed up the flow and the wake goes unstable —
 * is not competing with the other sliders.
 *
 * The obstacle's size and angle of attack are deliberately absent from this
 * panel: they are direct-manipulation quantities, changed by dragging the
 * handles on the body itself (see ObstacleSizeAngleHandleNode and friends),
 * and a slider duplicating them would be a second, competing interface.
 *
 * Sliders are hand-laid-out (label and value on one line, track below) rather
 * than NumberControls. A NumberControl carries a title, arrow buttons and a
 * number display and runs about 70 px tall; the panel's controls do not fit
 * beside a 350 px field, and the arrow buttons buy nothing for parameters that
 * are explored by sweeping rather than by setting an exact value.
 *
 * Vortex detail, dye persistence and grid resolution used to live here; all three are
 * display/quality knobs rather than physics controls, so they were promoted to
 * Preferences → Simulation (see FluidDynamicsPreferencesNode).
 *
 * The tracer-dot checkbox is a checkbox rather than a fifth entry in the "Show"
 * picker because it is additive: the dots mark parcels of fluid, and they are
 * worth having over any of the four fields rather than instead of one.
 */

import { DerivedProperty, type Property, type TReadOnlyProperty } from "scenerystack/axon";
import { Dimension2, toFixed } from "scenerystack/dot";
import { optionize } from "scenerystack/phet-core";
import { StringUtils } from "scenerystack/phetcommon";
import { HBox, type Node, Text, VBox } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import { Checkbox, ComboBox, HSlider } from "scenerystack/sun";
import FluidDynamicsColors from "../../FluidDynamicsColors.js";
import {
  CONTROL_LABEL_FONT_SIZE,
  CONTROL_PANEL_WIDTH,
  FLOW_SPEED_RANGE,
  SLIDER_THUMB_SIZE,
  SLIDER_THUMB_TOUCH_DILATION_X_PX,
  SLIDER_THUMB_TOUCH_DILATION_Y_PX,
  SLIDER_TRACK_HEIGHT_PX,
  SLIDER_TRACK_INSET_PX,
  VISCOSITY_RANGE,
} from "../../FluidDynamicsConstants.js";
import { StringManager } from "../../i18n/StringManager.js";
import { FLUID_DYNAMICS_COMBO_BOX_OPTIONS, LIGHT_SURFACE_TEXT_FILL } from "../FluidDynamicsButtonOptions.js";
import { FluidDynamicsPanel, type FluidDynamicsPanelOptions } from "../FluidDynamicsPanel.js";
import type { FluidModel } from "../model/FluidModel.js";
import { LAB_OBSTACLE_SHAPES, type ObstacleShape } from "../model/ObstacleShape.js";
import { VISUALIZATION_MODES, type VisualizationMode } from "../model/VisualizationMode.js";
import { formatViscosity, linearTrack, logarithmicTrack, type SliderTrack } from "./sliderTracks.js";

type SelfOptions = {
  /** Viscosity, obstacle shape and the visualization picker. */
  readonly showFullControls?: boolean;
};

export type FluidControlPanelOptions = SelfOptions & FluidDynamicsPanelOptions;

export class FluidControlPanel extends FluidDynamicsPanel {
  /** Every interactive node, in the order a keyboard user should reach them. */
  public readonly controlsInOrder: Node[];

  private readonly disposeFluidControlPanel: () => void;

  public constructor(model: FluidModel, listParent: Node, providedOptions?: FluidControlPanelOptions) {
    const options = optionize<FluidControlPanelOptions, SelfOptions, FluidDynamicsPanelOptions>()(
      { showFullControls: false },
      providedOptions,
    );

    const strings = StringManager.getInstance().getFluidStrings();
    const a11y = StringManager.getInstance().getFluidA11yStrings();

    // Written out rather than looked up by key, so adding a member to any of the
    // as-const unions in common/model/ fails to compile until it has a label.
    const shapeLabels: Record<ObstacleShape, TReadOnlyProperty<string>> = {
      none: strings.shapes.noneStringProperty,
      cylinder: strings.shapes.cylinderStringProperty,
      plate: strings.shapes.plateStringProperty,
      airfoil: strings.shapes.airfoilStringProperty,
      ellipse: strings.shapes.ellipseStringProperty,
    };
    const visualizationLabels: Record<VisualizationMode, TReadOnlyProperty<string>> = {
      dye: strings.visualizations.dyeStringProperty,
      speed: strings.visualizations.speedStringProperty,
      vorticity: strings.visualizations.vorticityStringProperty,
      pressure: strings.visualizations.pressureStringProperty,
    };
    const disposers: (() => void)[] = [];
    const controls: Node[] = [];

    const slider = (specification: SliderSpecification): Node => {
      const built = createSlider(specification);
      disposers.push(built.dispose);
      controls.push(built.slider);
      return built.node;
    };

    const children: Node[] = [
      slider({
        valueProperty: model.flowSpeedProperty,
        track: linearTrack(model.flowSpeedProperty, FLOW_SPEED_RANGE),
        label: strings.controls.flowSpeedStringProperty,
        valuePattern: strings.controls.speedValuePatternStringProperty,
        format: (speed) => toFixed(speed, 2),
        accessibleName: a11y.flowSpeedStringProperty,
        accessibleHelpText: a11y.flowSpeedHelpTextStringProperty,
      }),
    ];

    if (options.showFullControls) {
      children.push(
        slider({
          valueProperty: model.kinematicViscosityProperty,
          track: logarithmicTrack(model.kinematicViscosityProperty, VISCOSITY_RANGE),
          label: strings.controls.viscosityStringProperty,
          valuePattern: strings.controls.viscosityValuePatternStringProperty,
          format: formatViscosity,
          accessibleName: a11y.viscosityStringProperty,
          accessibleHelpText: a11y.viscosityHelpTextStringProperty,
        }),
      );

      const shapeBox = createComboBox<ObstacleShape>(
        model.obstacleShapeProperty,
        LAB_OBSTACLE_SHAPES,
        (shape) => shapeLabels[shape],
        strings.controls.obstacleShapeStringProperty,
        a11y.obstacleShapeStringProperty,
        listParent,
      );
      const visualizationBox = createComboBox<VisualizationMode>(
        model.visualizationModeProperty,
        VISUALIZATION_MODES,
        (mode) => visualizationLabels[mode],
        strings.controls.visualizationStringProperty,
        a11y.visualizationStringProperty,
        listParent,
      );

      for (const box of [shapeBox, visualizationBox]) {
        children.push(box.node);
        controls.push(box.comboBox);
        disposers.push(box.dispose);
      }
    }

    // Both screens: the dots are the one control here that shows *where the
    // fluid goes* rather than what it is doing, and that is as much the Intro
    // screen's question as the Lab's.
    const tracerLabel = new Text(strings.controls.tracersStringProperty, {
      font: new PhetFont(CONTROL_LABEL_FONT_SIZE),
      fill: FluidDynamicsColors.textColorProperty,
      maxWidth: CONTROL_PANEL_WIDTH * 0.75,
    });
    const tracerCheckbox = new Checkbox(model.tracersVisibleProperty, tracerLabel, {
      // The panel is a dark surface, so the box takes the panel's own text
      // colour rather than the light-surface fill the combo-box list uses.
      checkboxColor: FluidDynamicsColors.textColorProperty,
      checkboxColorBackground: FluidDynamicsColors.panelBackgroundColorProperty,
      spacing: 8,
      accessibleName: a11y.tracersStringProperty,
      accessibleHelpText: a11y.tracersHelpTextStringProperty,
    });
    children.push(tracerCheckbox);
    controls.push(tracerCheckbox);
    disposers.push(() => {
      tracerCheckbox.dispose();
      tracerLabel.dispose();
    });

    super(new VBox({ children, spacing: 12, align: "left", stretch: true }), options);

    this.controlsInOrder = controls;
    this.disposeFluidControlPanel = () => {
      for (const dispose of disposers.splice(0)) {
        dispose();
      }
    };
  }

  public override dispose(): void {
    this.disposeFluidControlPanel();
    super.dispose();
  }
}

type SliderSpecification = {
  /** The quantity shown in the readout, in its own units. */
  readonly valueProperty: TReadOnlyProperty<number>;
  readonly track: SliderTrack;
  readonly label: TReadOnlyProperty<string>;
  readonly valuePattern: TReadOnlyProperty<string>;
  readonly format: (value: number) => string;
  readonly accessibleName: TReadOnlyProperty<string>;
  readonly accessibleHelpText: TReadOnlyProperty<string>;
};

/** A label-and-value line above a slider track. */
function createSlider(specification: SliderSpecification): { node: Node; slider: Node; dispose: () => void } {
  const { valueProperty, track, label, valuePattern, format, accessibleName, accessibleHelpText } = specification;

  const valueStringProperty = new DerivedProperty([valueProperty, valuePattern], (value, pattern) =>
    StringUtils.fillIn(pattern, { value: format(value) }),
  );

  const labelText = new Text(label, {
    font: new PhetFont(CONTROL_LABEL_FONT_SIZE),
    fill: FluidDynamicsColors.textColorProperty,
    maxWidth: CONTROL_PANEL_WIDTH * 0.6,
  });
  const valueText = new Text(valueStringProperty, {
    font: new PhetFont(CONTROL_LABEL_FONT_SIZE),
    fill: FluidDynamicsColors.accentColorProperty,
    maxWidth: CONTROL_PANEL_WIDTH * 0.4,
  });

  const slider = new HSlider(track.property, track.range, {
    trackSize: SLIDER_TRACK_SIZE,
    thumbSize: SLIDER_THUMB_SIZE,
    // The thumb is drawn narrow so the sliders stack compactly beside the
    // field; a finger needs a bigger target than that, and the dilation gives
    // it one without widening the visible control.
    thumbTouchAreaXDilation: SLIDER_THUMB_TOUCH_DILATION_X_PX,
    thumbTouchAreaYDilation: SLIDER_THUMB_TOUCH_DILATION_Y_PX,
    accessibleName,
    accessibleHelpText,
    // Screen readers hear exactly what the readout shows, unit included. The
    // text is rebuilt when the readout changes language, too.
    pdomCreateAriaValueText: () => valueStringProperty.value,
    pdomDependencies: [valueStringProperty],
    keyboardStep: track.keyboardStep,
    shiftKeyboardStep: track.shiftKeyboardStep,
    pageKeyboardStep: track.pageKeyboardStep,
  });

  const node = new VBox({
    spacing: 4,
    align: "left",
    stretch: true,
    children: [
      new HBox({ children: [labelText, valueText], spacing: 8, justify: "spaceBetween", stretch: true }),
      slider,
    ],
  });

  return {
    node,
    slider,
    dispose: () => {
      slider.dispose();
      valueText.dispose();
      labelText.dispose();
      valueStringProperty.dispose();
      track.dispose?.();
    },
  };
}

/** A labelled combo box over an as-const union of model values. */
function createComboBox<T extends string>(
  property: Property<T>,
  values: readonly T[],
  labelFor: (value: T) => TReadOnlyProperty<string>,
  label: TReadOnlyProperty<string>,
  accessibleName: TReadOnlyProperty<string>,
  listParent: Node,
): { node: Node; comboBox: Node; dispose: () => void } {
  const itemTexts: Text[] = [];

  const comboBox = new ComboBox(
    property,
    values.map((value) => {
      const text = new Text(labelFor(value), {
        font: new PhetFont(CONTROL_LABEL_FONT_SIZE),
        // The combo box's list is a light surface in both color profiles, so its
        // item labels must use the dark light-surface fill, not the panel fill.
        fill: LIGHT_SURFACE_TEXT_FILL,
      });
      itemTexts.push(text);
      return { value, createNode: () => text };
    }),
    listParent,
    { ...FLUID_DYNAMICS_COMBO_BOX_OPTIONS, accessibleName },
  );

  const labelText = new Text(label, {
    font: new PhetFont(CONTROL_LABEL_FONT_SIZE),
    fill: FluidDynamicsColors.textColorProperty,
    maxWidth: CONTROL_PANEL_WIDTH * 0.5,
  });

  return {
    node: new HBox({ children: [labelText, comboBox], spacing: 8, justify: "spaceBetween", stretch: true }),
    comboBox,
    dispose: () => {
      comboBox.dispose();
      labelText.dispose();
      for (const text of itemTexts) {
        text.dispose();
      }
    },
  };
}

const SLIDER_TRACK_SIZE = new Dimension2(CONTROL_PANEL_WIDTH - SLIDER_TRACK_INSET_PX, SLIDER_TRACK_HEIGHT_PX);

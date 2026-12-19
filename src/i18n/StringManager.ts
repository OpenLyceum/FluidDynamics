/**
 * StringManager.ts
 *
 * Centralizes all localized string access for the simulation.
 *
 * Strings are loaded from JSON files per locale and wrapped in reactive
 * Property objects by SceneryStack. When the user switches language in the
 * Preferences dialog, all StringProperties update automatically.
 *
 * ── How to add a locale ───────────────────────────────────────────────────────
 * 1. Create src/i18n/strings_XX.json with the same keys as strings_en.json
 * 2. Import it below and add `XX: stringsXX` to the locale map
 * 3. Add "XX" to `availableLocales` in src/init.ts
 *
 * ── How to add a string ───────────────────────────────────────────────────────
 * 1. Add the key + English value to strings_en.json
 * 2. Add the same key + translated value to ALL other locale files
 *    (TypeScript will show an error here if any locale is missing a key)
 * 3. Expose the new StringProperty via a new getter method below
 */

import type { ReadOnlyProperty } from "scenerystack/axon";
import { LocalizedString } from "scenerystack/chipper";
import stringsEn from "./strings_en.json";
import stringsEs from "./strings_es.json";
import stringsFr from "./strings_fr.json";

// ── Compile-time key-parity check ─────────────────────────────────────────────
// English is the canonical shape; every other locale must match it exactly.
// TypeScript errors here if any locale file is missing (or adds) a key relative to
// English. Add one `satisfies` line per new locale so the check stays exhaustive.
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsFr satisfies typeof stringsEn);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEn satisfies typeof stringsFr);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEs satisfies typeof stringsEn);
// biome-ignore lint/complexity/noVoid: intentional compile-time type assertion
void (stringsEn satisfies typeof stringsEs);

// ── Build the reactive string property tree ───────────────────────────────────
const stringProperties = LocalizedString.getNestedStringProperties({
  en: stringsEn,
  fr: stringsFr,
  es: stringsEs,
});

/**
 * StringManager is a singleton that provides typed access to all localized
 * strings. Use `StringManager.getInstance()` everywhere — never construct it
 * directly.
 */
export class StringManager {
  private static instance: StringManager | null = null;

  private constructor() {
    // Private — obtain via getInstance()
  }

  public static getInstance(): StringManager {
    if (StringManager.instance === null) {
      StringManager.instance = new StringManager();
    }
    return StringManager.instance;
  }

  /**
   * The simulation title shown in the navigation bar and browser tab.
   * Updates automatically when the locale changes.
   */
  public getTitleStringProperty(): ReadOnlyProperty<string> {
    return stringProperties.titleStringProperty;
  }

  /**
   * Screen name StringProperties used when constructing Screen instances.
   * Each property updates automatically when the locale changes.
   */
  public getScreenNames(): {
    readonly introStringProperty: ReadOnlyProperty<string>;
    readonly labStringProperty: ReadOnlyProperty<string>;
  } {
    return {
      introStringProperty: stringProperties.screens.introStringProperty,
      labStringProperty: stringProperties.screens.labStringProperty,
    };
  }

  /** Accessibility strings for the Intro screen. */
  public getIntroA11yStrings() {
    return stringProperties.a11y.intro;
  }

  /** Accessibility strings for the Lab screen. */
  public getLabA11yStrings() {
    return stringProperties.a11y.lab;
  }

  /**
   * Visible labels for the fluid controls, shared by both screens.
   *
   * The `shapes`, `visualizations`, `resolutions` and `regimes` groups are keyed
   * by the same identifiers as the as-const unions in common/model/, so a value
   * can be used to look its own label up.
   */
  public getFluidStrings() {
    return {
      controls: stringProperties.controls,
      shapes: stringProperties.shapes,
      visualizations: stringProperties.visualizations,
      resolutions: stringProperties.resolutions,
      regimes: stringProperties.regimes,
    };
  }

  /** Accessibility strings for the fluid field and its controls, shared by both screens. */
  public getFluidA11yStrings() {
    return stringProperties.a11y.fluid;
  }

  /**
   * Messages shown when WebGPU is unavailable. Keys after `unavailableTitle`
   * match the `GpuUnavailableReason` codes in common/gpu/webgpuSupport.ts.
   */
  public getWebGPUStrings() {
    return stringProperties.webgpu;
  }

  /** Accessibility strings for every screen, one group per screen key. */
  public getA11yStrings() {
    return stringProperties.a11y;
  }

  /**
   * Simulation-specific preference labels shown in Preferences → Simulation.
   */
  public getPreferences() {
    return stringProperties.preferences;
  }

  /**
   * Row labels and section headings for the keyboard-help dialog.
   *
   * These are consumed by the HotkeyData instances in
   * common/view/ObstacleHandleKeyboard.ts, which are in turn the single source
   * the listeners and the dialog both read — so a label here always describes a
   * binding that actually exists.
   */
  public getKeyboardHelpStrings() {
    return stringProperties.keyboardHelp;
  }
}

import type { ScreeningFlag } from '../../data/schema';

export type Mode = 'light' | 'balanced' | 'max';
export type Tolerance = 'low' | 'normal';
export type CapsuleSizeId = '0' | '00';

export interface CalculatorInput {
  weightKg: number;
  mode: Mode;
  tolerance: Tolerance;
  /** Flags the user ticked in the safety screen. Any flag blocks the calculation. */
  screening: ScreeningFlag[];
  baseId: string;
  moduleIds: string[];
  capsuleSize: CapsuleSizeId;
  batchServings: number;
  /** Optional label values; omitted or empty means the dataset defaults. */
  overrides?: IngredientOverride[];
  /**
   * Ingredients for which the user explicitly chose the plain powder with the default content (spec 12.5).
   * Every `formChoiceRequired` ingredient of the base needs exactly one choice: listed here, or overridden.
   */
  confirmedDefaults?: string[];
  /**
   * Ingredients for which the user has an extract without a stated ratio or caffeine content (spec 12.6).
   * Such a product cannot be dosed safely: every entry makes the input invalid, so nothing is computed.
   */
  unknownExtracts?: string[];
}

/** A value the user read off the package of the product they bought (spec 12.2). Exactly one field is set. */
export interface IngredientOverride {
  ingredientId: string;
  /** Caffeine content in % (caffeine sources). Taken as exact only outside the sourced range (spec 12.6). */
  caffeinePercent?: number;
  /** Extract ratio n for an n:1 extract (fixed actives). 1 = plain dried material. */
  extractRatio?: number;
}

export type InputField = keyof CalculatorInput;

export interface InputError {
  field: InputField;
  code:
    | 'out_of_range'
    | 'not_integer'
    | 'unknown_id'
    | 'duplicate'
    | 'not_overridable'
    | 'form_choice_missing'
    /** Both the confirmed default powder and a label value for the same ingredient (spec 12.5). */
    | 'conflicting_choice'
    /** An extract without a stated ratio or content: refused, never computed (spec 12.6). */
    | 'unknown_extract';
  /** The ingredient an `overrides`, `confirmedDefaults` or `unknownExtracts` error is about, when the input named one. */
  ingredientId?: string;
}

export interface IngredientAmount {
  ingredientId: string;
  mg: number;
}

export interface BatchLine {
  ingredientId: string;
  grams: number;
}

export type Warning = 'max_mode' | 'geometric_dilution' | 'daily_limit_low';

export interface CalculatorResult {
  caffeineTargetMg: number;
  /**
   * Real caffeine per serving: depends on where in its range each source falls.
   * After clamping, `max` equals `caffeineTargetMg` and `min <= max`.
   */
  caffeinePerServingMg: { min: number; max: number };
  capsulesPerServing: number;
  perServing: IngredientAmount[];
  /**
   * The base's fixed actives. `mg` is the mass that goes into the blend; `rootEquivalentMg`
   * is the dose in dried-material equivalents, which the UL counts.
   */
  fixedActives: { ingredientId: string; mg: number; rootEquivalentMg: number; extractRatio: number }[];
  /** The label values used, echoed so the UI can say the result depends on them. */
  labelValues: IngredientOverride[];
  perCapsule: IngredientAmount[];
  batch: BatchLine[];
  batchCapsules: number;
  maxServingsPerDay: number;
  warnings: Warning[];
}

export type CalculatorOutcome =
  /** `flags` may be empty for malformed input (e.g. a non-array screening); the UI must then show a generic reason. */
  | { kind: 'blocked'; flags: ScreeningFlag[] }
  | { kind: 'invalid'; errors: InputError[] }
  | { kind: 'unfeasible'; reason: 'too_many_capsules'; capsulesNeeded: number }
  | { kind: 'unfeasible'; reason: 'daily_limit_below_one' }
  | { kind: 'ok'; result: CalculatorResult };

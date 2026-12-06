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
  /** Modules are not offered in v3 (spec 14.5): any entry makes the input invalid. */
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
  /** Extract ratio n for an n:1 extract (recipe ingredients with extract-ratio bounds). 1 = plain dried material. */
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

export type Warning =
  | 'max_mode'
  /** The active fraction was reduced below the mode's (spec 14.3); the result says why and by how much. */
  | 'fraction_reduced'
  /** Under 60 kg in a mode other than light: a recommendation, never a block (spec 14.3). */
  | 'light_recommended'
  | 'daily_limit_low';

/**
 * A recipe ingredient with an extract-ratio bound (ginseng). `mg` is the mass that goes into the
 * blend; `rootEquivalentMg` is the dose in dried-material equivalents, which the UL counts.
 */
export interface RecipeActive {
  ingredientId: string;
  mg: number;
  rootEquivalentMg: number;
  extractRatio: number;
}

/** Why the active fraction was reduced (spec 14.3): the per-serving caffeine cap, or the capsule's fill. */
export type ReductionReason = 'caffeine_cap' | 'capsule_fill';

export interface CalculatorResult {
  /** The mode's share of active mix in the capsule (spec 14.2): max 1, balanced 0.8, light 0.5. */
  requestedFraction: number;
  /**
   * The share actually used: min(requestedFraction, fillMg / M1, cap / C1), where M1 and C1 are the
   * active mass and the caffeine maximum at fraction 1 and cap = min(200, 3 × tolerance × kg) (spec 14.3).
   */
  activeFraction: number;
  /** The constraints that set `activeFraction` below `requestedFraction`; empty when nothing was reduced. */
  reductionReasons: ReductionReason[];
  /** When reduced: the strongest mode whose fraction is at most `activeFraction`, or null if none is. Null otherwise. */
  suggestedMode: Mode | null;
  /**
   * Real caffeine per serving: depends on where in its range each source falls. `max` uses the
   * upper content bounds (or the exact label value) and is what every cap is checked against.
   */
  caffeinePerServingMg: { min: number; max: number };
  /** Always 1 in v3: one serving is one capsule (spec 14.1). */
  capsulesPerServing: number;
  /** Every recipe entry, in recipe order, then the filler. Together they weigh the capsule's fillMg. */
  perServing: IngredientAmount[];
  recipeActives: RecipeActive[];
  /** The label values used, echoed so the UI can say the result depends on them. */
  labelValues: IngredientOverride[];
  /** Equal to `perServing` (one capsule per serving); kept for the UI until Task 4. */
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
  | { kind: 'unfeasible'; reason: 'daily_limit_below_one' }
  | { kind: 'ok'; result: CalculatorResult };

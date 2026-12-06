import type { Mode, Tolerance } from './types';

/*
 * Caffeine limits: EFSA NDA Panel (2015), Scientific Opinion on the safety of
 * caffeine. EFSA Journal 13(5):4102. https://doi.org/10.2903/j.efsa.2015.4102
 * Single doses up to 200 mg (about 3 mg/kg for a 70 kg adult) and habitual
 * intake up to 400 mg/day raise no safety concerns for healthy adults.
 * These are hard caps: nothing in this module may produce more.
 */
export const SINGLE_DOSE_CAP_MG = 200;
export const DAILY_CAP_MG = 400;
export const MAX_MG_PER_KG = 3;

export const MG_PER_KG: Record<Mode, number> = { light: 1.0, balanced: 1.75, max: MAX_MG_PER_KG };

/** Tolerance only ever lowers the dose. */
export const TOLERANCE_FACTOR: Record<Tolerance, number> = { low: 0.7, normal: 1.0 };

/** Share of a capsule's volume that home filling realistically reaches. */
export const FILL_FACTOR = 0.9;
export const MAX_CAPSULES_PER_SERVING = 3;
/** A practical ceiling; the caffeine and UL limits can only lower it. */
export const MAX_SERVINGS_PER_DAY = 3;

export const WEIGHT_KG = { min: 40, max: 150 } as const;
export const BATCH_SERVINGS = { min: 10, max: 200 } as const;

/** Sources this concentrated must be pre-diluted before mixing (spec 6.2). */
export const HIGH_POTENCY_MG_PER_G = 500;

/** Absorbs floating-point noise in floor/ceil on exact boundaries. */
export const EPSILON = 1e-9;

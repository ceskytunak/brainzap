/*
 * Zod-free runtime constants. Client components import values from here so the
 * validation library never ships to the browser; schema.ts re-exports them.
 */

export const SCREENING_FLAGS = [
  'pregnancy_or_breastfeeding',
  'under_18',
  'heart_or_blood_pressure',
  'medication',
  'ulcer_or_hyperthyroidism',
] as const;

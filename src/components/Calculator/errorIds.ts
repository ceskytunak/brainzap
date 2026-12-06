import type { InputError } from '../../lib/calculator';

/**
 * The element id of an error message, shared by the outcome view (which renders it) and the form
 * (which points `aria-describedby` at it). Ingredient errors get their own id per code and ingredient.
 */
export function errorElementId(idPrefix: string, e: InputError): string {
  return e.ingredientId === undefined
    ? `${idPrefix}-error-${e.field}`
    : `${idPrefix}-error-${e.field}-${e.code}-${e.ingredientId}`;
}

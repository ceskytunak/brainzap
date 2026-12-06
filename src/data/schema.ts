import { z } from 'zod';

/**
 * Schema for everything the calculator and the ingredient pages read from
 * src/data/*.yaml. Validation runs at build time, so a malformed number never
 * reaches a page or a dose.
 */

import { SCREENING_FLAGS } from './constants';

export { SCREENING_FLAGS };
export const screeningFlagSchema = z.enum(SCREENING_FLAGS);
export type ScreeningFlag = z.infer<typeof screeningFlagSchema>;

const idSchema = z.string().regex(/^[a-z0-9_]+$/, 'ids are lower_snake_case');

const localizedTextSchema = z.strictObject({
  cs: z.string().trim().min(1),
  en: z.string().trim().min(1).optional(),
});

export const sourceSchema = z.strictObject({
  title: z.string().trim().min(1),
  url: z.httpUrl(),
  publisher: z.enum(['EFSA', 'EU', 'EMA', 'PubMed', 'CZ', 'other']),
  accessed: z.iso.date(),
});
export type Source = z.infer<typeof sourceSchema>;

/**
 * draft = not yet verified against sources. Allowed in development and in
 * preview channels; the production build refuses to start with any draft
 * (see assertNoDrafts).
 */
const statusSchema = z.enum(['draft', 'approved']);

const provenance = {
  status: statusSchema,
  sources: z.array(sourceSchema),
};

/** An approved entry without a source is exactly what the spec forbids. */
function requireSourcesWhenApproved(
  entry: { status: 'draft' | 'approved'; sources: Source[] },
  ctx: z.RefinementCtx,
): void {
  if (entry.status === 'approved' && entry.sources.length === 0) {
    ctx.addIssue({ code: 'custom', path: ['sources'], message: 'approved entries need at least one source' });
  }
}

export const ingredientSchema = z
  .strictObject({
    id: idSchema,
    name: localizedTextSchema,
    role: z.enum(['caffeine_source', 'filler', 'module_active']),
    caffeineMgPerG: z
      .strictObject({ min: z.number().nonnegative(), max: z.number().positive() })
      .refine((r) => r.min <= r.max, 'caffeineMgPerG.min must be <= max')
      .optional(),
    /** Allowed range for a caffeine % read off a package label (spec 12.2; caffeine sources only). */
    caffeineOverridePercent: z
      .strictObject({ min: z.number().positive(), max: z.number().positive().max(100) })
      .refine((r) => r.min <= r.max, 'caffeineOverridePercent.min must be <= max')
      .optional(),
    /** Allowed range for an extract ratio n:1 read off a label; 1 is the plain dried material (spec 12.2). */
    extractRatioOverride: z
      .strictObject({ min: z.number().min(1), max: z.number().min(1) })
      .refine((r) => r.min <= r.max, 'extractRatioOverride.min must be <= max')
      .optional(),
    /**
     * The user must say which form they bought: the default powder, or a label value (spec 12.5).
     * Only meaningful with override bounds.
     */
    formChoiceRequired: z.boolean().optional(),
    /** Informational only since spec 14.1: the calculator fills by mass, not by volume. */
    bulkDensityGPerMl: z.number().positive().optional(),
    ...provenance,
  })
  .superRefine((ingredient, ctx) => {
    requireSourcesWhenApproved(ingredient, ctx);
    if (ingredient.role === 'caffeine_source' && ingredient.caffeineMgPerG === undefined) {
      ctx.addIssue({ code: 'custom', path: ['caffeineMgPerG'], message: 'caffeine sources need caffeineMgPerG' });
    }
    if (ingredient.role !== 'caffeine_source' && ingredient.caffeineMgPerG !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['caffeineMgPerG'],
        message: 'only caffeine_source ingredients may declare caffeineMgPerG',
      });
    }
    if (ingredient.role !== 'caffeine_source' && ingredient.caffeineOverridePercent !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['caffeineOverridePercent'],
        message: 'only caffeine_source ingredients may declare caffeineOverridePercent',
      });
    }
    if (ingredient.role !== 'module_active' && ingredient.extractRatioOverride !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['extractRatioOverride'],
        message: 'only module_active ingredients may declare extractRatioOverride',
      });
    }
    if (
      ingredient.formChoiceRequired !== undefined &&
      ingredient.caffeineOverridePercent === undefined &&
      ingredient.extractRatioOverride === undefined
    ) {
      ctx.addIssue({ code: 'custom', path: ['formChoiceRequired'], message: 'formChoiceRequired needs override bounds' });
    }
  });
export type Ingredient = z.infer<typeof ingredientSchema>;

/** A module active at a fixed dose. `mgPerServing` counts dried-material equivalents (spec 12.1). */
const fixedDoseSchema = z.strictObject({
  ingredient: idSchema,
  mgPerServing: z.number().positive(),
  /** Tolerable upper intake (EFSA) or legal daily maximum for this ingredient, if one exists. */
  ulMgPerDay: z.number().positive().optional(),
});

/**
 * One entry of a base recipe (spec 14.2): the owner's reference amount per serving, in the
 * ingredient's default form (dried root for ginseng, the plain powder for caffeine sources).
 * The calculator scales every entry by the same factor to fill the capsule.
 */
const recipeEntrySchema = z.strictObject({
  ingredient: idSchema,
  mg: z.number().positive(),
  /** Tolerable upper intake (EFSA) or legal daily maximum, in the same units as `mg`, if one exists. */
  ulMgPerDay: z.number().positive().optional(),
});
export type RecipeEntry = z.infer<typeof recipeEntrySchema>;

export const baseSchema = z
  .strictObject({
    id: idSchema,
    name: localizedTextSchema,
    /** Ingredient that fills the capsule mass left after the active mix (spec 14.2). */
    filler: idSchema,
    recipe: z.array(recipeEntrySchema).min(1),
    ...provenance,
  })
  .superRefine(requireSourcesWhenApproved);
export type Base = z.infer<typeof baseSchema>;

export const moduleSchema = z
  .strictObject({
    id: idSchema,
    name: localizedTextSchema,
    ingredients: z
      .array(fixedDoseSchema)
      .min(1),
    contraindications: z.array(screeningFlagSchema),
    ...provenance,
  })
  .superRefine(requireSourcesWhenApproved);
export type Module = z.infer<typeof moduleSchema>;

export const capsuleSchema = z
  .strictObject({
    // Spec 14.1: one serving is one size 00 capsule; size 0 is not offered.
    id: z.enum(['00'], { error: 'capsule id must be the string "00" (quote it in YAML)' }),
    /** Informational: the capsule's volume from the manufacturer's chart. */
    volumeMl: z.number().positive(),
    /** Powder mass one hand-filled capsule holds; the serving is exactly this much (spec 14.1). */
    fillMg: z.number().positive(),
    ...provenance,
  })
  .superRefine(requireSourcesWhenApproved);
export type Capsule = z.infer<typeof capsuleSchema>;

/**
 * A label warning (spec 13). `kind` is for the owner's review and is never printed:
 * regulatory = verbatim legal text; implementing = our wording of a legal requirement
 * that sets no fixed text; monograph = our translation of a monograph.
 */
export const warningSchema = z
  .strictObject({
    id: idSchema,
    /** general, caffeine and storage warnings are always printed; the others only with that ingredient or module. */
    scope: z.union([
      z.enum(['general', 'caffeine', 'storage']),
      z.strictObject({ ingredient: idSchema }),
      z.strictObject({ module: idSchema }),
    ]),
    kind: z.enum(['regulatory', 'implementing', 'monograph']),
    text: localizedTextSchema,
    /** Position on the label, ascending. */
    order: z.number(),
    ...provenance,
  })
  .superRefine(requireSourcesWhenApproved);
export type LabelWarning = z.infer<typeof warningSchema>;

export const datasetSchema = z
  .strictObject({
    ingredients: z.array(ingredientSchema).min(1),
    bases: z.array(baseSchema).min(1),
    modules: z.array(moduleSchema),
    capsules: z.array(capsuleSchema).min(1),
    warnings: z.array(warningSchema),
  })
  .superRefine((data, ctx) => {
    for (const key of ['ingredients', 'bases', 'modules', 'capsules', 'warnings'] as const) {
      const seen = new Set<string>();
      data[key].forEach((entry, index) => {
        if (seen.has(entry.id)) {
          ctx.addIssue({ code: 'custom', path: [key, index, 'id'], message: `duplicate id "${entry.id}"` });
        }
        seen.add(entry.id);
      });
    }

    const roleOf = new Map<string, Ingredient['role']>();
    for (const i of data.ingredients) if (!roleOf.has(i.id)) roleOf.set(i.id, i.role);
    const needsFormChoice = new Set(data.ingredients.filter((i) => i.formChoiceRequired === true).map((i) => i.id));
    const expectUnique = (ids: string[], basePath: (string | number)[]) => {
      const seen = new Set<string>();
      ids.forEach((id, index) => {
        if (seen.has(id)) {
          ctx.addIssue({ code: 'custom', path: [...basePath, index, 'ingredient'], message: `ingredient "${id}" listed twice` });
        }
        seen.add(id);
      });
    };
    const expectRole = (id: string, role: Ingredient['role'], path: (string | number)[]) => {
      const actual = roleOf.get(id);
      if (actual === undefined) {
        ctx.addIssue({ code: 'custom', path, message: `unknown ingredient "${id}"` });
      } else if (actual !== role) {
        ctx.addIssue({ code: 'custom', path, message: `"${id}" has role ${actual}, expected ${role}` });
      }
    };

    const caffeineSources = new Set(data.ingredients.filter((i) => i.role === 'caffeine_source').map((i) => i.id));
    data.bases.forEach((base, b) => {
      expectRole(base.filler, 'filler', ['bases', b, 'filler']);
      base.recipe.forEach((entry, e) => {
        const path = ['bases', b, 'recipe', e, 'ingredient'];
        const role = roleOf.get(entry.ingredient);
        if (role === undefined) {
          ctx.addIssue({ code: 'custom', path, message: `unknown ingredient "${entry.ingredient}"` });
        } else if (role === 'filler') {
          ctx.addIssue({ code: 'custom', path, message: `"${entry.ingredient}" has role filler, expected caffeine_source or module_active` });
        }
        // An extract ratio multiplies the dose a user can put in; the daily limit must then exist.
        // Caffeine sources are limited by the caffeine caps instead.
        if (role === 'module_active' && needsFormChoice.has(entry.ingredient) && entry.ulMgPerDay === undefined) {
          ctx.addIssue({ code: 'custom', path: ['bases', b, 'recipe', e, 'ulMgPerDay'], message: 'recipe entry needs ulMgPerDay' });
        }
      });
      if (!base.recipe.some((entry) => caffeineSources.has(entry.ingredient))) {
        ctx.addIssue({ code: 'custom', path: ['bases', b, 'recipe'], message: 'recipe needs at least one caffeine_source' });
      }
      expectUnique(base.recipe.map((entry) => entry.ingredient), ['bases', b, 'recipe']);
    });

    const inRecipeOf = new Map<string, string>();
    for (const base of data.bases) {
      for (const entry of base.recipe) if (!inRecipeOf.has(entry.ingredient)) inRecipeOf.set(entry.ingredient, base.id);
    }
    // An extract ratio scales a recipe entry's mass; anywhere else it would mean nothing.
    data.ingredients.forEach((ingredient, i) => {
      if (ingredient.extractRatioOverride !== undefined && !inRecipeOf.has(ingredient.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['ingredients', i, 'extractRatioOverride'],
          message: 'extractRatioOverride is only for recipe ingredients',
        });
      }
    });

    // A module dose of a recipe ingredient would escape the recipe's extract ratio and its UL (spec 12.5).
    data.modules.forEach((module, m) => {
      module.ingredients.forEach((entry, e) => {
        const path = ['modules', m, 'ingredients', e, 'ingredient'];
        expectRole(entry.ingredient, 'module_active', path);
        const baseId = inRecipeOf.get(entry.ingredient);
        if (baseId !== undefined) {
          ctx.addIssue({ code: 'custom', path, message: `"${entry.ingredient}" is in the recipe of base "${baseId}"` });
        }
      });
      expectUnique(module.ingredients.map((entry) => entry.ingredient), ['modules', m, 'ingredients']);
    });

    const moduleIds = new Set(data.modules.map((m) => m.id));
    data.warnings.forEach((warning, w) => {
      const scope = warning.scope;
      if (typeof scope === 'string') return;
      if ('ingredient' in scope && !roleOf.has(scope.ingredient)) {
        ctx.addIssue({ code: 'custom', path: ['warnings', w, 'scope', 'ingredient'], message: `unknown ingredient "${scope.ingredient}"` });
      }
      if ('module' in scope && !moduleIds.has(scope.module)) {
        ctx.addIssue({ code: 'custom', path: ['warnings', w, 'scope', 'module'], message: `unknown module "${scope.module}"` });
      }
    });
  });
export type Dataset = z.infer<typeof datasetSchema>;

export function parseDataset(raw: unknown): Dataset {
  const result = datasetSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid BrainZap dataset:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export function listDrafts(data: Dataset): string[] {
  return [
    ...data.ingredients.filter((e) => e.status === 'draft').map((e) => `ingredient:${e.id}`),
    ...data.bases.filter((e) => e.status === 'draft').map((e) => `base:${e.id}`),
    ...data.modules.filter((e) => e.status === 'draft').map((e) => `module:${e.id}`),
    ...data.capsules.filter((e) => e.status === 'draft').map((e) => `capsule:${e.id}`),
    ...data.warnings.filter((e) => e.status === 'draft').map((e) => `warning:${e.id}`),
  ];
}

export function assertNoDrafts(data: Dataset): void {
  const drafts = listDrafts(data);
  if (drafts.length > 0) {
    throw new Error(`Production build refused: unapproved data entries: ${drafts.join(', ')}`);
  }
}

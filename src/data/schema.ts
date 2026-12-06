import { z } from 'zod';

/**
 * Schema for everything the calculator and the ingredient pages read from
 * src/data/*.yaml. Validation runs at build time, so a malformed number never
 * reaches a page or a dose.
 */

export const SCREENING_FLAGS = [
  'pregnancy_or_breastfeeding',
  'under_18',
  'heart_or_blood_pressure',
  'medication',
] as const;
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
    bulkDensityGPerMl: z.number().positive(),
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
  });
export type Ingredient = z.infer<typeof ingredientSchema>;

export const baseSchema = z
  .strictObject({
    id: idSchema,
    name: localizedTextSchema,
    /** Ingredient that fills the capsule volume left after the actives. */
    filler: idSchema,
    caffeineShare: z
      .array(z.strictObject({ ingredient: idSchema, share: z.number().positive().max(1) }))
      .min(1),
    ...provenance,
  })
  .superRefine(requireSourcesWhenApproved);
export type Base = z.infer<typeof baseSchema>;

export const moduleSchema = z
  .strictObject({
    id: idSchema,
    name: localizedTextSchema,
    ingredients: z
      .array(
        z.strictObject({
          ingredient: idSchema,
          mgPerServing: z.number().positive(),
          /** EFSA tolerable upper intake level for this ingredient, if one exists. */
          ulMgPerDay: z.number().positive().optional(),
        }),
      )
      .min(1),
    contraindications: z.array(screeningFlagSchema),
    ...provenance,
  })
  .superRefine(requireSourcesWhenApproved);
export type Module = z.infer<typeof moduleSchema>;

export const capsuleSchema = z
  .strictObject({
    id: z.enum(['0', '00'], { error: 'capsule id must be the string "0" or "00" (quote it in YAML)' }),
    volumeMl: z.number().positive(),
    ...provenance,
  })
  .superRefine(requireSourcesWhenApproved);
export type Capsule = z.infer<typeof capsuleSchema>;

const SHARE_SUM_TOLERANCE = 1e-9;

export const datasetSchema = z
  .strictObject({
    ingredients: z.array(ingredientSchema).min(1),
    bases: z.array(baseSchema).min(1),
    modules: z.array(moduleSchema),
    capsules: z.array(capsuleSchema).min(1),
  })
  .superRefine((data, ctx) => {
    for (const key of ['ingredients', 'bases', 'modules', 'capsules'] as const) {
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

    data.bases.forEach((base, b) => {
      expectRole(base.filler, 'filler', ['bases', b, 'filler']);
      base.caffeineShare.forEach((entry, s) =>
        expectRole(entry.ingredient, 'caffeine_source', ['bases', b, 'caffeineShare', s, 'ingredient']),
      );
      expectUnique(base.caffeineShare.map((entry) => entry.ingredient), ['bases', b, 'caffeineShare']);
      const sum = base.caffeineShare.reduce((total, entry) => total + entry.share, 0);
      if (Math.abs(sum - 1) > SHARE_SUM_TOLERANCE) {
        ctx.addIssue({ code: 'custom', path: ['bases', b, 'caffeineShare'], message: `shares sum to ${sum}, expected 1` });
      }
    });

    data.modules.forEach((module, m) => {
      module.ingredients.forEach((entry, e) =>
        expectRole(entry.ingredient, 'module_active', ['modules', m, 'ingredients', e, 'ingredient']),
      );
      expectUnique(module.ingredients.map((entry) => entry.ingredient), ['modules', m, 'ingredients']);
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
  ];
}

export function assertNoDrafts(data: Dataset): void {
  const drafts = listDrafts(data);
  if (drafts.length > 0) {
    throw new Error(`Production build refused: unapproved data entries: ${drafts.join(', ')}`);
  }
}

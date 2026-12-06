import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/*
 * Prose lives here; numbers live in src/data. An ingredient or module page
 * links to its data entry through `dataId` and never repeats a number.
 */
const ingredients = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/ingredients' }),
  schema: z.object({ dataId: z.string().min(1), summary: z.string().min(1) }).strict(),
});

const modules = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/modules' }),
  schema: z.object({ dataId: z.string().min(1), summary: z.string().min(1) }).strict(),
});

const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages' }),
  schema: z.object({ title: z.string().min(1), description: z.string().min(1) }).strict(),
});

export const collections = { ingredients, modules, pages };

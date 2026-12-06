/**
 * Locale plumbing. Czech is the default and is served unprefixed; English will
 * live under /en/ once translated. Everything locale-aware imports from here.
 */
export const LOCALES = ['cs'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'cs';

export const LOCALE_TAGS: Record<Locale, string> = { cs: 'cs-CZ' };

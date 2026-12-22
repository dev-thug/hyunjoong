export const i18n = {
  defaultLocale: 'ko',
  locales: ['ko', 'en'],
} as const;

export type Locale = (typeof i18n)['locales'][number];

export const LOCALE_COOKIE = {
  name: 'NEXT_LOCALE',
  maxAge: 60 * 60 * 24 * 365,
} as const;

export const isSupportedLocale = (value: unknown): value is Locale =>
  typeof value === 'string' &&
  (i18n.locales as readonly string[]).includes(value);

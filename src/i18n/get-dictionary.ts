import { DEFAULT_LOCALE, type Locale } from "@/i18n/config";

export type Dictionary = {
  messaging: Record<string, string>;
  common: Record<string, string>;
  navigation: Record<string, string>;
  auth: Record<string, string>;
  onboarding: Record<string, string>;
  player: Record<string, string>;
  club: Record<string, string>;
  errors: Record<string, string>;
  admin: Record<string, string>;
  legal: Record<string, string>;
  championships: Record<string, string>;
};

const dictionaries: Record<Locale, () => Promise<Dictionary>> = {
  fr: async () => ({
    messaging: (await import("@/i18n/locales/fr/messaging.json")).default,
    common: (await import("@/i18n/locales/fr/common.json")).default,
    navigation: (await import("@/i18n/locales/fr/navigation.json")).default,
    auth: (await import("@/i18n/locales/fr/auth.json")).default,
    onboarding: (await import("@/i18n/locales/fr/onboarding.json")).default,
    player: (await import("@/i18n/locales/fr/player.json")).default,
    club: (await import("@/i18n/locales/fr/club.json")).default,
    errors: (await import("@/i18n/locales/fr/errors.json")).default,
    admin: (await import("@/i18n/locales/fr/admin.json")).default,
    legal: (await import("@/i18n/locales/fr/legal.json")).default,
    championships: (await import("@/i18n/locales/fr/championships.json")).default,
  }),
  en: async () => ({
    messaging: (await import("@/i18n/locales/en/messaging.json")).default,
    common: (await import("@/i18n/locales/en/common.json")).default,
    navigation: (await import("@/i18n/locales/en/navigation.json")).default,
    auth: (await import("@/i18n/locales/en/auth.json")).default,
    onboarding: (await import("@/i18n/locales/en/onboarding.json")).default,
    player: (await import("@/i18n/locales/en/player.json")).default,
    club: (await import("@/i18n/locales/en/club.json")).default,
    errors: (await import("@/i18n/locales/en/errors.json")).default,
    admin: (await import("@/i18n/locales/en/admin.json")).default,
    legal: (await import("@/i18n/locales/en/legal.json")).default,
    championships: (await import("@/i18n/locales/en/championships.json")).default,
  }),
};

export async function getDictionary(locale: Locale): Promise<Dictionary> {
  const loader = dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE];
  return loader();
}

import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { de } from "./locales/de";
import { en } from "./locales/en";

export const defaultNS = "translation";

export const resources = {
  en: { translation: en },
  de: { translation: de },
} as const;

export type SupportedLanguage = keyof typeof resources;

const supportedLanguages = ["en", "de"] as const satisfies readonly SupportedLanguage[];

const defaultLanguage: SupportedLanguage = "en";

/** Language of the interface, which is kept apart from the content language of the dataset. */
const LANGUAGE_KEY = "ragold-language";

function isSupported(language: string | null | undefined): language is SupportedLanguage {
  return supportedLanguages.some((supported) => supported === language);
}

function detectLanguage(): SupportedLanguage {
  const stored = localStorage.getItem(LANGUAGE_KEY);
  const browser = new Intl.Locale(navigator.language).language;

  if (isSupported(stored)) {
    return stored;
  }

  return isSupported(browser) ? browser : defaultLanguage;
}

void i18n.use(initReactI18next).init({
  resources,
  lng: detectLanguage(),
  fallbackLng: defaultLanguage,
  defaultNS,
  interpolation: {
    escapeValue: false,
  },
});

i18n.on("languageChanged", (language) => {
  document.documentElement.lang = language;
  localStorage.setItem(LANGUAGE_KEY, language);
});

document.documentElement.lang = i18n.language;

export default i18n;

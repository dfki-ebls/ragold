import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { de } from "@/i18n/locales/de";
import { en } from "@/i18n/locales/en";

export const defaultNS = "translation";

export const resources = {
  en: { translation: en },
  de: { translation: de },
} as const;

export type SupportedLanguage = keyof typeof resources;

const defaultLanguage: SupportedLanguage = "en";

/** Language of the interface, which is kept apart from the content language of the dataset. */
const LANGUAGE_KEY = "ragold-language";

function isSupported(language: string | null | undefined): language is SupportedLanguage {
  return language != null && Object.hasOwn(resources, language);
}

/** The stored choice, else the first supported language that the browser prefers. */
function detectLanguage(): SupportedLanguage {
  const stored = localStorage.getItem(LANGUAGE_KEY);

  if (isSupported(stored)) {
    return stored;
  }

  const preferred = navigator.languages.map((tag) => tag.split("-")[0].toLowerCase());
  return preferred.find(isSupported) ?? defaultLanguage;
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

// Timestamps in the interface language, such as `{{date, timestamp}}` with an ISO timestamp.
i18n.services.formatter?.addCached("timestamp", (language) => {
  const format = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" });
  return (value: string) => format.format(new Date(value));
});

i18n.on("languageChanged", (language) => {
  document.documentElement.lang = language;
  localStorage.setItem(LANGUAGE_KEY, language);
});

document.documentElement.lang = i18n.language;

export default i18n;

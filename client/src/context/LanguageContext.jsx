import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { SUPPORTED_LANGUAGES, translations } from '../i18n/translations';

const STORAGE_KEY = 'smart_soil_lang';
const VALID_CODES = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    return saved && VALID_CODES.has(saved) ? saved : 'en';
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, language);
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((code) => {
    if (VALID_CODES.has(code)) {
      setLanguageState(code);
    }
  }, []);

  const t = useCallback(
    (key, fallback) => {
      const dict = translations[language] || translations.en;
      return dict[key] || translations.en[key] || fallback || key;
    },
    [language]
  );

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        languages: SUPPORTED_LANGUAGES,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}

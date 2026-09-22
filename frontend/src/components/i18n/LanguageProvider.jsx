// Language context provider — wraps the app, exposes `lang`, `t(key, vars)`,
// and `toggle()`. Language persists in localStorage (see src/i18n).
import { createContext, useContext, useCallback, useState } from 'react';
import { translate, HI_LANG, EN_LANG, STORAGE_KEY, detectInitialLang } from '../../i18n';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(detectInitialLang);

  const toggle = useCallback(() => {
    setLang((prev) => {
      const next = prev === HI_LANG ? EN_LANG : HI_LANG;
      if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, next);
      return next;
    });
  }, []);

  // t(key, vars?) — supports dotted keys from translations.js and simple NOUNS
  const t = useCallback(
    (key, vars) => translate(key, lang, vars),
    [lang],
  );

  return (
    <LanguageContext.Provider value={{ lang, toggle, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) return { lang: EN_LANG, toggle: () => {}, t: (l) => l };
  return ctx;
}

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { translations } from '../i18n/translations';
import { updateBusinessSettings, getAuthHeaders, API_URL } from '../services/api';

const LanguageContext = createContext(null);

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', native: 'English', flag: '🇬🇧' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', flag: '🇮🇳' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు', flag: '🇮🇳' },
];

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem('stocksaathi_lang');
      if (saved && ['en', 'hi', 'te'].includes(saved)) return saved;
    } catch (_) {}
    return 'en';
  });

  const setLang = useCallback(async (newLang) => {
    if (!['en', 'hi', 'te'].includes(newLang)) return;
    setLangState(newLang);
    try {
      localStorage.setItem('stocksaathi_lang', newLang);
      document.documentElement.lang = newLang;
    } catch (_) {}

    // Persist to backend user/business profile if available
    try {
      const headers = getAuthHeaders();
      if (headers['Authorization']) {
        await fetch(`${API_URL}/auth/me`, {
          method: 'PATCH',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ preferredLanguage: newLang }),
        }).catch(() => {});
      }
      await updateBusinessSettings({ preferredLanguage: newLang }).catch(() => {});
    } catch (_) {}
  }, []);

  useEffect(() => {
    try {
      document.documentElement.lang = lang;
    } catch (_) {}
  }, [lang]);

  const t = useCallback(
    (keyPath, params = {}) => {
      const keys = String(keyPath).split('.');
      let current = translations[lang] || translations.en;

      for (const k of keys) {
        if (current && typeof current === 'object' && k in current) {
          current = current[k];
        } else {
          current = null;
          break;
        }
      }

      // Fallback to English if missing in selected language
      if (current === null || current === undefined) {
        let fallback = translations.en;
        for (const k of keys) {
          if (fallback && typeof fallback === 'object' && k in fallback) {
            fallback = fallback[k];
          } else {
            fallback = null;
            break;
          }
        }
        current = fallback !== null && fallback !== undefined ? fallback : '';
      }

      if (!current) {
        if (typeof params === 'string') return params;
        if (params && typeof params === 'object' && params.default) return params.default;
        return keys[keys.length - 1] || keyPath;
      }

      if (typeof current !== 'string') {
        return current;
      }

      // Replace interpolated params like {count} or {name}
      if (params && typeof params === 'object') {
        return Object.keys(params).reduce((str, paramKey) => {
          return str.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), params[paramKey]);
        }, current);
      }

      return current;
    },
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, supportedLanguages: SUPPORTED_LANGUAGES }}>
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

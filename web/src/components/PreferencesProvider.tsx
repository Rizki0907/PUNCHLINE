"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { DICT, type Dictionary, type Lang } from "@/lib/i18n";

export type ThemeMode = "light" | "dark";

interface PrefContextValue {
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
  lang: Lang;
  setLang: (next: Lang) => void;
  t: Dictionary;
}

const PrefContext = createContext<PrefContextValue>({
  theme: "light",
  setTheme: () => {},
  toggleTheme: () => {},
  lang: "en",
  setLang: () => {},
  t: DICT.en,
});

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("punchline_theme");
      if (savedTheme === "dark" || savedTheme === "light") {
        setThemeState(savedTheme);
        document.documentElement.dataset.theme = savedTheme;
      } else {
        document.documentElement.dataset.theme = "light";
      }
      const savedLang = localStorage.getItem("punchline_lang");
      if (savedLang === "id" || savedLang === "en") {
        setLangState(savedLang);
        document.documentElement.lang = savedLang;
      }
    } catch {
      document.documentElement.dataset.theme = "light";
    }
  }, []);

  function setTheme(next: ThemeMode) {
    setThemeState(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("punchline_theme", next);
    } catch {
      // Ignore storage quota issues
    }
  }

  function toggleTheme() {
    setTheme(theme === "light" ? "dark" : "light");
  }

  function setLang(next: Lang) {
    setLangState(next);
    document.documentElement.lang = next;
    try {
      localStorage.setItem("punchline_lang", next);
    } catch {
      // Ignore storage quota issues
    }
  }

  return (
    <PrefContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        lang,
        setLang,
        t: DICT[lang],
      }}
    >
      {children}
    </PrefContext.Provider>
  );
}

export function usePrefs(): PrefContextValue {
  return useContext(PrefContext);
}

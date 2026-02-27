'use client';
import React, { createContext, useState, useEffect, useContext, ReactNode } from 'react';

export type Theme = 'light' | 'dark' | 'custom';

export type ThemeColors = {
  primary: string;
  background: string;
  foreground: string;
  textPrimary: string;
  textSecondary: string;
  border: string;
  accent: string;
  success: string;
  danger: string;
  linkColor: string;
}

export type ThemeColorKey = keyof ThemeColors;

// Variables map
export const THEME_VARIABLES: Record<keyof ThemeColors, string> = {
  primary: '--color-primary',
  background: '--color-background',
  foreground: '--color-foreground',
  textPrimary: '--color-text-primary',
  textSecondary: '--color-text-secondary',
  border: '--color-border',
  accent: '--color-accent',
  success: '--color-success',
  danger: '--color-danger',
  linkColor: '--color-link',
};

const DEFAULT_CUSTOM_THEME: ThemeColors = {
  primary: '#3b82f6',
  background: '#ffffff',
  foreground: '#f3f4f6',
  textPrimary: '#111827',
  textSecondary: '#6b7280',
  border: '#e5e7eb',
  accent: '#f9fafb',
  success: '#22c55e',
  danger: '#ef4444',
  linkColor: '#3b82f6',
}

export type SavedTheme = {
  name: string;
  colors: ThemeColors;
}

interface ThemeContextProps {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  customColors: ThemeColors;
  updateCustomColors: (colors: Partial<ThemeColors>) => void;
  resetCustomTheme: () => void;
  savedThemes: SavedTheme[];
  saveNamedTheme: (name: string) => void;
  loadNamedTheme: (name: string) => void;
  deleteNamedTheme: (name: string) => void;
}

const ThemeContext = createContext<ThemeContextProps | undefined>(undefined);

export const ThemeProvider = ({ children, defaultTheme: initialDefaultTheme }: { children: ReactNode, defaultTheme?: string }) => {
  const [theme, setThemeState] = useState<Theme>('light'); 
  const [customColors, setCustomColors] = useState<ThemeColors>(DEFAULT_CUSTOM_THEME);
  const [savedThemes, setSavedThemes] = useState<SavedTheme[]>([]);

  useEffect(() => {    
    // Load current custom colors from local storage if available
    const savedCustom = localStorage.getItem('yaply-custom-theme');
    if (savedCustom) {
      try {
        setCustomColors({ ...DEFAULT_CUSTOM_THEME, ...JSON.parse(savedCustom) });
      } catch (e) {
        console.error("Failed to load custom theme", e);
      }
    }

    // Load saved named themes
    const savedNamedThemes = localStorage.getItem('yaply-saved-themes');
    if (savedNamedThemes) {
      try {
        setSavedThemes(JSON.parse(savedNamedThemes));
      } catch (e) {
        console.error("Failed to load saved themes", e);
      }
    }

    // Restore active theme: if user had previously chosen custom, honour it
    const savedActiveTheme = localStorage.getItem('yaply-active-theme') as Theme | null;
    if (savedActiveTheme === 'custom' && savedCustom) {
      setThemeState('custom');
    } else {
      let newTheme: Theme = 'light';
      if(initialDefaultTheme === 'custom') newTheme = 'custom'; 
      else newTheme = initialDefaultTheme === 'white' ? 'light' : 'dark';
      setThemeState(newTheme);
    }
  }, [initialDefaultTheme]);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark', 'custom'); 
    root.classList.add(theme);

    // If custom theme active, apply CSS variables inline 
    if (theme === 'custom') {
      Object.entries(customColors).forEach(([key, value]) => {
        const cssVar = THEME_VARIABLES[key as keyof ThemeColors];
        if (cssVar) {
          root.style.setProperty(cssVar, value);
        }
      });
    } else {
        // Clear custom styles when switching back to class-based themes
        Object.values(THEME_VARIABLES).forEach((cssVar) => {
            root.style.removeProperty(cssVar);
        });
    }
  }, [theme, customColors]);

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
    localStorage.setItem('yaply-active-theme', newTheme);
  };

  const updateCustomColors = (colors: Partial<ThemeColors>) => {
    const newColors = { ...customColors, ...colors };
    setCustomColors(newColors);
    localStorage.setItem('yaply-custom-theme', JSON.stringify(newColors));
    if (theme !== 'custom') {
        setTheme('custom');
    }
  };
  
  const resetCustomTheme = () => {
    setCustomColors(DEFAULT_CUSTOM_THEME);
    localStorage.setItem('yaply-custom-theme', JSON.stringify(DEFAULT_CUSTOM_THEME));
  };

  const saveNamedTheme = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const newEntry: SavedTheme = { name: trimmed, colors: { ...customColors } };
    const updated = [
      ...savedThemes.filter((t) => t.name !== trimmed),
      newEntry,
    ];
    setSavedThemes(updated);
    localStorage.setItem('yaply-saved-themes', JSON.stringify(updated));
  };

  const loadNamedTheme = (name: string) => {
    const found = savedThemes.find((t) => t.name === name);
    if (!found) return;
    const newColors = { ...DEFAULT_CUSTOM_THEME, ...found.colors };
    setCustomColors(newColors);
    localStorage.setItem('yaply-custom-theme', JSON.stringify(newColors));
    setTheme('custom');
  };

  const deleteNamedTheme = (name: string) => {
    const updated = savedThemes.filter((t) => t.name !== name);
    setSavedThemes(updated);
    localStorage.setItem('yaply-saved-themes', JSON.stringify(updated));
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, customColors, updateCustomColors, resetCustomTheme, savedThemes, saveNamedTheme, loadNamedTheme, deleteNamedTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
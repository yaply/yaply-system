'use client';
import React, { createContext, useState, useEffect, useContext, ReactNode } from 'react';

type Theme = 'light' | 'dark'; // Add more themes if needed

interface ThemeContextProps {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextProps | undefined>(undefined);

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [theme, setThemeState] = useState<Theme>('light'); // Default theme

  useEffect(() => {
    // Load theme from local storage or user preference on initial load
    const storedTheme = localStorage.getItem('theme') as Theme | null;
    // You might also check system preference: window.matchMedia('(prefers-color-scheme: dark)').matches
    if (storedTheme) {
      setThemeState(storedTheme);
    } else {
      // Default or system preference logic
    }
  }, []);

  useEffect(() => {
    // Apply theme class to root element and save preference
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark'); // Remove previous theme classes
    root.classList.add(theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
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
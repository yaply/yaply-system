'use client';
import React, { createContext, useState, useEffect, useContext, ReactNode } from 'react';

type Theme = 'light' | 'dark'; // Add more themes if needed

interface ThemeContextProps {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextProps | undefined>(undefined);

export const ThemeProvider = ({ children, defaultTheme: initialDefaultTheme }: { children: ReactNode, defaultTheme?: string }) => {
  const [theme, setThemeState] = useState<Theme>('light'); // Default theme

  useEffect(() => {    
    let newTheme: Theme = 'light'; // Default to light
    newTheme = initialDefaultTheme === 'white' ? 'light' : 'dark';
    
    setThemeState(newTheme);
  }, [initialDefaultTheme]);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark'); // Remove previous theme classes
    root.classList.add(theme);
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
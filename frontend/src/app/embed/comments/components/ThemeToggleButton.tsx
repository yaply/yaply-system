'use client';

import { useTheme } from '@/app/embed/comments/context/ThemeContext'; 
import { useEffect } from 'react';
import { RiMoonFill, RiSunFill } from 'react-icons/ri'; 

export const ThemeToggleButton = () => {
  const { theme, setTheme } = useTheme();

  const toggleTheme = () => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  };

  if (!theme) return null;

  return (
    <button
      onClick={toggleTheme}
      className="p-2 rounded-md text-text-secondary hover:text-text-primary hover:bg-foreground transition-colors"
      aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
    >
      {theme === 'light' ? <RiMoonFill size={20} /> : <RiSunFill size={20} />}
    </button>
  );
};
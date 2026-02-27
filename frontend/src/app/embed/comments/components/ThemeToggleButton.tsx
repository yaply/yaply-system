'use client';

import { useTheme } from '@/app/embed/comments/context/ThemeContext';
import { RiPaletteLine } from 'react-icons/ri';
import { useState } from 'react';
import { ThemeEditor } from './ThemeEditor';

export const ThemeToggleButton = () => {
  const { theme } = useTheme();
  const [showEditor, setShowEditor] = useState(false);

  if (!theme) return null;

  return (
    <>
      <button
        onClick={() => setShowEditor(true)}
        className={`p-2 rounded-md transition-colors ${
          theme === 'custom'
            ? 'text-primary bg-primary/10'
            : 'text-text-secondary hover:text-text-primary hover:bg-foreground'
        }`}
        aria-label="Theme settings"
      >
        <RiPaletteLine size={20} />
      </button>

      {showEditor && (
        <ThemeEditor onClose={() => setShowEditor(false)} />
      )}
    </>
  );
};

'use client';

import React, { useRef, useState } from 'react';
import { useTheme, ThemeColorKey, Theme } from '../context/ThemeContext';
import {
  RiCloseLine,
  RiRefreshLine,
  RiSaveLine,
  RiDeleteBinLine,
  RiPaletteLine,
  RiLayoutGridLine,
  RiSunLine,
  RiMoonLine,
  RiMagicLine,
} from 'react-icons/ri';

interface ThemeEditorProps {
  onClose: () => void;
}

type ColorGroup = {
  label: string;
  keys: ThemeColorKey[];
};

const COLOR_GROUPS: ColorGroup[] = [
  {
    label: 'Backgrounds',
    keys: ['background', 'foreground', 'accent'],
  },
  {
    label: 'Text',
    keys: ['textPrimary', 'textSecondary'],
  },
  {
    label: 'Interactive',
    keys: ['primary', 'linkColor'],
  },
  {
    label: 'Border & States',
    keys: ['border', 'success', 'danger'],
  },
];

const COLOR_LABELS: Record<ThemeColorKey, string> = {
  primary: 'Primary',
  background: 'Page Background',
  foreground: 'Surface',
  textPrimary: 'Primary Text',
  textSecondary: 'Secondary Text',
  border: 'Border',
  accent: 'Accent Fill',
  success: 'Success',
  danger: 'Danger',
  linkColor: 'Links',
};

const THEME_OPTIONS: { value: Theme; label: string; icon: React.ReactNode }[] = [
  { value: 'light', label: 'Light', icon: <RiSunLine size={15} /> },
  { value: 'dark', label: 'Dark', icon: <RiMoonLine size={15} /> },
  { value: 'custom', label: 'Custom', icon: <RiMagicLine size={15} /> },
];

function ColorRow({
  colorKey,
  value,
  onChange,
}: {
  colorKey: ThemeColorKey;
  value: string;
  onChange: (key: ThemeColorKey, val: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [localHex, setLocalHex] = useState(value);

  React.useEffect(() => {
    setLocalHex(value);
  }, [value]);

  const handleHexCommit = () => {
    const trimmed = localHex.trim();
    const valid = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed);
    if (valid) {
      onChange(colorKey, trimmed);
    } else {
      setLocalHex(value);
    }
  };

  return (
    <div className="flex items-center gap-3 py-2">
      <div className="relative flex-shrink-0">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-8 h-8 rounded-md border-2 border-white/20 shadow-md ring-1 ring-black/10 transition-transform hover:scale-110 active:scale-95"
          style={{ backgroundColor: value }}
          title="Pick color"
        />
        <input
          ref={inputRef}
          type="color"
          value={value}
          onChange={(e) => {
            setLocalHex(e.target.value);
            onChange(colorKey, e.target.value);
          }}
          className="sr-only"
          tabIndex={-1}
        />
      </div>
      <span className="flex-1 text-sm font-medium text-text-primary leading-none">
        {COLOR_LABELS[colorKey]}
      </span>
      <input
        type="text"
        value={localHex}
        onChange={(e) => setLocalHex(e.target.value)}
        onBlur={handleHexCommit}
        onKeyDown={(e) => e.key === 'Enter' && handleHexCommit()}
        maxLength={7}
        className="w-[5.5rem] text-xs font-mono px-2 py-1.5 rounded-md border border-border bg-background text-text-secondary focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-colors uppercase"
        spellCheck={false}
      />
    </div>
  );
}

type Tab = 'colors' | 'saved';

export const ThemeEditor = ({ onClose }: ThemeEditorProps) => {
  const {
    theme,
    setTheme,
    customColors,
    updateCustomColors,
    resetCustomTheme,
    savedThemes,
    saveNamedTheme,
    loadNamedTheme,
    deleteNamedTheme,
  } = useTheme();

  const [activeTab, setActiveTab] = useState<Tab>('colors');
  const [newThemeName, setNewThemeName] = useState('');

  const handleColorChange = (key: ThemeColorKey, value: string) => {
    updateCustomColors({ [key]: value });
  };

  const handleSave = () => {
    const trimmed = newThemeName.trim();
    if (!trimmed) return;
    saveNamedTheme(trimmed);
    setNewThemeName('');
  };

  return (
    /* Backdrop */
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      {/* Panel — stop click propagation so clicks inside don't close */}
      <div
        className="relative w-full max-w-md bg-popover border border-border rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header ── */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-foreground/60">
          <RiPaletteLine size={16} className="text-primary flex-shrink-0" />
          <h3 className="flex-1 font-semibold text-sm text-text-primary">Theme Settings</h3>
          <button
            onClick={resetCustomTheme}
            className="p-1.5 rounded-md text-text-secondary hover:text-primary hover:bg-primary/10 transition-colors"
            title="Reset custom colors to defaults"
          >
            <RiRefreshLine size={16} />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-text-secondary hover:text-text-primary hover:bg-foreground transition-colors"
          >
            <RiCloseLine size={16} />
          </button>
        </div>

        {/* ── Mode Switcher ── */}
        <div className="px-4 pt-4 pb-2">
          <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-2">
            Mode
          </p>
          <div className="grid grid-cols-3 gap-2">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setTheme(opt.value)}
                className={`flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium border transition-all ${
                  theme === opt.value
                    ? 'bg-primary text-white border-primary shadow-sm'
                    : 'bg-foreground/50 text-text-secondary border-border hover:border-primary/40 hover:text-text-primary'
                }`}
              >
                {opt.icon}
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── Tabs ── */}
        <div className="flex p-1 bg-foreground/50 mx-4 mt-3 mb-2 rounded-lg border border-border/40">
          <button
            onClick={() => setActiveTab('colors')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-md transition-colors ${
              activeTab === 'colors'
                ? 'bg-primary text-white'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <RiPaletteLine size={16} />
            Colors
          </button>
          <button
            onClick={() => setActiveTab('saved')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-md transition-colors ${
              activeTab === 'saved'
                ? 'bg-primary text-white'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <RiLayoutGridLine size={16} />
            Saved
            {savedThemes.length > 0 && (
              <span className={`ml-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${
                activeTab === 'saved' ? 'bg-white text-primary' : 'bg-primary text-white'
              }`}>
                {savedThemes.length}
              </span>
            )}
          </button>
        </div>

        {/* ── Tab Content ── */}
        <div className="overflow-y-auto flex-1 min-h-0">
          {activeTab === 'colors' && (
            <div className="p-4 space-y-5">
              {theme !== 'custom' && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-primary/8 border border-primary/20 text-xs text-primary">
                  <RiMagicLine size={14} className="mt-0.5 flex-shrink-0" />
                  <span>Editing a color will automatically switch you to <strong>Custom</strong> mode.</span>
                </div>
              )}
              {COLOR_GROUPS.map((group) => (
                <div key={group.label}>
                  <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-2">
                    {group.label}
                  </p>
                  <div className="bg-foreground/50 rounded-lg px-3 divide-y divide-border/50">
                    {group.keys.map((key) => (
                      <ColorRow
                        key={key}
                        colorKey={key}
                        value={customColors[key] || '#000000'}
                        onChange={handleColorChange}
                      />
                    ))}
                  </div>
                </div>
              ))}

              {/* ── Save current colors inside Custom Colors tab ── */}
              <div className="pt-2 mt-4 border-t border-border">
                <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-2">
                  Save current colors
                </p>
                <div className="flex flex-col gap-2">
                  <input
                    type="text"
                    value={newThemeName}
                    onChange={(e) => setNewThemeName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                    placeholder="Theme name…"
                    maxLength={32}
                    className="w-full text-sm px-3 py-2 rounded-lg border border-border bg-foreground text-text-primary placeholder:text-text-secondary focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-colors"
                  />
                  <button
                    onClick={handleSave}
                    disabled={!newThemeName.trim()}
                    className="flex items-center justify-center gap-1.5 w-full px-3 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:brightness-110 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-md"
                  >
                    <RiSaveLine size={14} />
                    Save theme
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'saved' && (
            <div className="p-4 space-y-5">
              {savedThemes.length > 0 ? (
                <div>
                  <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-2">
                    Your themes
                  </p>
                  <div className="space-y-2">
                    {savedThemes.map((t) => (
                      <div
                        key={t.name}
                        onClick={() => loadNamedTheme(t.name)}
                        className="flex items-center gap-2 p-2.5 bg-foreground/50 rounded-lg border border-border/60 cursor-pointer hover:border-primary/40 hover:bg-primary/5 transition-colors group"
                        title="Click to apply"
                      >
                        <div className="flex gap-0.5 flex-shrink-0 rounded-sm overflow-hidden">
                          {(['background', 'primary', 'textPrimary', 'border'] as ThemeColorKey[]).map(
                            (k) => (
                              <div
                                key={k}
                                className="w-4 h-6"
                                style={{ backgroundColor: t.colors[k] }}
                              />
                            )
                          )}
                        </div>
                        <span
                          className="flex-1 text-sm font-medium text-text-primary truncate group-hover:text-primary transition-colors"
                          title={t.name}
                        >
                          {t.name}
                        </span>
                        <button
                          onClick={(e) => { e.stopPropagation(); deleteNamedTheme(t.name); }}
                          className="p-1.5 rounded-md text-text-secondary hover:text-red-500 hover:bg-red-500/10 transition-colors flex-shrink-0"
                          title="Delete theme"
                        >
                          <RiDeleteBinLine size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 py-12 text-center">
                  <RiLayoutGridLine size={32} className="text-text-secondary/40" />
                  <p className="text-sm text-text-secondary font-medium">No saved themes yet</p>
                  <p className="text-xs text-text-secondary/60 max-w-[200px]">
                    Customize colors and click "Save theme" in the first tab to see them here.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

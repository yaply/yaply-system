export interface AvatarBorderDefinition {
  id: string;
  name: string;
  description: string;
  /** Outer wrapper styles — the border effect shows through the padding */
  getWrapperStyle: (size: number) => React.CSSProperties;
  /** Keyframe CSS to inject (if animated) */
  keyframes?: string;
}

/**
 * All available avatar border decorations.
 * The "none" entry means no decoration is applied.
 */
export const AVATAR_BORDERS: AvatarBorderDefinition[] = [
  {
    id: "none",
    name: "None",
    description: "No border decoration",
    getWrapperStyle: () => ({}),
  },
  {
    id: "flame",
    name: "Flame",
    description: "A fiery animated ring",
    getWrapperStyle: (size) => ({
      background: "linear-gradient(45deg, #ff4500, #ff8c00, #ff4500, #ff6347, #ff4500)",
      backgroundSize: "400% 400%",
      animation: "avatar-border-flame 3s ease infinite",
      padding: Math.max(2, Math.round(size * 0.065)) + "px",
      borderRadius: "50%",
    }),
    keyframes: `@keyframes avatar-border-flame {
  0% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
  100% { background-position: 0% 50%; }
}`,
  },
  {
    id: "ice",
    name: "Ice Crystal",
    description: "A cool frost border",
    getWrapperStyle: (size) => ({
      background: "linear-gradient(135deg, #a8edea, #76c7f0, #a8edea, #d4f1f9, #a8edea)",
      backgroundSize: "400% 400%",
      animation: "avatar-border-ice 4s ease infinite",
      padding: Math.max(2, Math.round(size * 0.065)) + "px",
      borderRadius: "50%",
    }),
    keyframes: `@keyframes avatar-border-ice {
  0% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
  100% { background-position: 0% 50%; }
}`,
  },
  {
    id: "rainbow",
    name: "Rainbow",
    description: "An animated rainbow ring",
    getWrapperStyle: (size) => ({
      background: "conic-gradient(from var(--avatar-border-angle, 0deg), #ff0000, #ff8800, #ffff00, #00ff00, #0088ff, #8800ff, #ff0000)",
      animation: "avatar-border-rainbow 3s linear infinite",
      padding: Math.max(2, Math.round(size * 0.065)) + "px",
      borderRadius: "50%",
    }),
    keyframes: `@property --avatar-border-angle {
  syntax: "<angle>";
  initial-value: 0deg;
  inherits: false;
}
@keyframes avatar-border-rainbow {
  to { --avatar-border-angle: 360deg; }
}`,
  },
  {
    id: "gold",
    name: "Gold",
    description: "A prestigious golden ring",
    getWrapperStyle: (size) => ({
      background: "linear-gradient(135deg, #d4a017, #f5d060, #d4a017, #c49000, #f5d060)",
      backgroundSize: "400% 400%",
      animation: "avatar-border-gold 4s ease infinite",
      padding: Math.max(2, Math.round(size * 0.065)) + "px",
      borderRadius: "50%",
      boxShadow: "0 0 8px rgba(212, 160, 23, 0.5)",
    }),
    keyframes: `@keyframes avatar-border-gold {
  0% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
  100% { background-position: 0% 50%; }
}`,
  },
  {
    id: "neon-green",
    name: "Neon Green",
    description: "A bright neon glow",
    getWrapperStyle: (size) => ({
      background: "linear-gradient(45deg, #00ff88, #00cc66, #00ff88, #33ffaa)",
      backgroundSize: "400% 400%",
      animation: "avatar-border-neon-green 2s ease infinite",
      padding: Math.max(2, Math.round(size * 0.065)) + "px",
      borderRadius: "50%",
      boxShadow: "0 0 10px rgba(0, 255, 136, 0.6), 0 0 20px rgba(0, 255, 136, 0.3)",
    }),
    keyframes: `@keyframes avatar-border-neon-green {
  0% { background-position: 0% 50%; box-shadow: 0 0 10px rgba(0,255,136,0.6), 0 0 20px rgba(0,255,136,0.3); }
  50% { background-position: 100% 50%; box-shadow: 0 0 15px rgba(0,255,136,0.8), 0 0 30px rgba(0,255,136,0.4); }
  100% { background-position: 0% 50%; box-shadow: 0 0 10px rgba(0,255,136,0.6), 0 0 20px rgba(0,255,136,0.3); }
}`,
  },
  {
    id: "purple-haze",
    name: "Purple Haze",
    description: "A mystical purple aura",
    getWrapperStyle: (size) => ({
      background: "linear-gradient(45deg, #8b5cf6, #a855f7, #c084fc, #8b5cf6, #7c3aed)",
      backgroundSize: "400% 400%",
      animation: "avatar-border-purple-haze 3s ease infinite",
      padding: Math.max(2, Math.round(size * 0.065)) + "px",
      borderRadius: "50%",
      boxShadow: "0 0 12px rgba(139, 92, 246, 0.5), 0 0 24px rgba(139, 92, 246, 0.2)",
    }),
    keyframes: `@keyframes avatar-border-purple-haze {
  0% { background-position: 0% 50%; box-shadow: 0 0 12px rgba(139,92,246,0.5), 0 0 24px rgba(139,92,246,0.2); }
  50% { background-position: 100% 50%; box-shadow: 0 0 18px rgba(139,92,246,0.7), 0 0 36px rgba(139,92,246,0.3); }
  100% { background-position: 0% 50%; box-shadow: 0 0 12px rgba(139,92,246,0.5), 0 0 24px rgba(139,92,246,0.2); }
}`,
  },
];

/** Look up a border by its ID, falling back to "none" */
export function getAvatarBorder(borderId: string | null | undefined): AvatarBorderDefinition {
  if (!borderId || borderId === "none") return AVATAR_BORDERS[0];
  return AVATAR_BORDERS.find((b) => b.id === borderId) ?? AVATAR_BORDERS[0];
}

/** Collect all keyframes that need injecting for the active borders on a page */
export function getAllBorderKeyframes(): string {
  return AVATAR_BORDERS.filter((b) => b.keyframes).map((b) => b.keyframes).join("\n");
}

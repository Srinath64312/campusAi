export type ThemeId =
  | "liquid-light"
  | "liquid-dark"
  | "light"
  | "dark"
  | "paper";

export interface ThemeOption {
  id: ThemeId;
  name: string;
  subtitle: string;
  isDark: boolean;
  isGlass: boolean;
  previewBg: string;
  previewAccent: string;
}

export const THEMES: ThemeOption[] = [
  {
    id: "liquid-light",
    name: "Liquid Glass",
    subtitle: "Frosted acrylic & light refraction",
    isDark: false,
    isGlass: true,
    previewBg: "linear-gradient(135deg, #EEF2FF 0%, #FFFFFF 50%, #CCFBF1 100%)",
    previewAccent: "#4F46E5",
  },
  {
    id: "liquid-dark",
    name: "Obsidian Glass",
    subtitle: "Smoked translucent midnight glass",
    isDark: true,
    isGlass: true,
    previewBg: "linear-gradient(135deg, #0F172A 0%, #1E1B4B 55%, #042F2E 100%)",
    previewAccent: "#14B8A6",
  },
  {
    id: "light",
    name: "Minimal Light",
    subtitle: "Crisp high-contrast workspace",
    isDark: false,
    isGlass: false,
    previewBg: "#F8FAFC",
    previewAccent: "#4F46E5",
  },
  {
    id: "dark",
    name: "Obsidian Dark",
    subtitle: "Solid slate low-glare studio",
    isDark: true,
    isGlass: false,
    previewBg: "#0B0F19",
    previewAccent: "#6366F1",
  },
  {
    id: "paper",
    name: "Scholar Paper",
    subtitle: "Warm parchment for deep reading",
    isDark: false,
    isGlass: false,
    previewBg: "#FBF8F1",
    previewAccent: "#0F766E",
  },
];

export function getThemeMeta(id: ThemeId): ThemeOption {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

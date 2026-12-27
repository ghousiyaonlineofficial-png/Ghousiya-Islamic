export type ThemePanelKey = "super_admin" | "area_admin" | "web_app" | "android";

export interface ThemeTemplate {
  id: string;
  nameEn: string;
  nameUr: string;
  mood: string;
  vars: {
    emerald950: string;
    emerald900: string;
    emerald800: string;
    emerald700: string;
    emerald100: string;
    emerald50: string;
    gold600: string;
    gold500: string;
    gold400: string;
    gold300: string;
    gold100: string;
    surface: string;
    bg: string;
    text: string;
    muted: string;
    border: string;
    radius: string;
    shadow: string;
  };
}

export const DEFAULT_THEME_ID = "emerald_gold";

export const THEME_TEMPLATES: ThemeTemplate[] = [
  {
    id: "emerald_gold",
    nameEn: "Ghousiya Emerald & Gold",
    nameUr: "غوثیہ زمرد اور گولڈ",
    mood: "Classic Royal Masjid",
    vars: {
      emerald950: "#05261e",
      emerald900: "#07372b",
      emerald800: "#0a4d3c",
      emerald700: "#126b54",
      emerald100: "#e3f2ed",
      emerald50: "#f2f8f5",
      gold600: "#a88318",
      gold500: "#c9a227",
      gold400: "#e3be5d",
      gold300: "#e5c76b",
      gold100: "#faf3da",
      surface: "#ffffff",
      bg: "#f4f7f5",
      text: "#10241e",
      muted: "#4b635b",
      border: "#d7e2dd",
      radius: "14px",
      shadow: "0 6px 20px rgba(7, 55, 43, 0.08)",
    },
  },
  {
    id: "madina_green",
    nameEn: "Madina Nabawi Green",
    nameUr: "مدینہ نبوی گرین",
    mood: "Serene Courtyard Green",
    vars: {
      emerald950: "#062c16",
      emerald900: "#0b4222",
      emerald800: "#125c31",
      emerald700: "#1a7a43",
      emerald100: "#e1f4e8",
      emerald50: "#f1faf4",
      gold600: "#9c7410",
      gold500: "#d1a32c",
      gold400: "#ecc456",
      gold300: "#f2d680",
      gold100: "#fdf5d7",
      surface: "#ffffff",
      bg: "#f3f9f5",
      text: "#0e2918",
      muted: "#456852",
      border: "#cfe4d6",
      radius: "18px",
      shadow: "0 6px 22px rgba(11, 66, 34, 0.09)",
    },
  },
  {
    id: "kaaba_obsidian",
    nameEn: "Kaaba Obsidian & Gold",
    nameUr: "کعبہ بلیک اور گولڈ",
    mood: "Luxury Kiswah Dark",
    vars: {
      emerald950: "#0c0c0e",
      emerald900: "#16161a",
      emerald800: "#222228",
      emerald700: "#34343d",
      emerald100: "#e9e5d8",
      emerald50: "#f6f4ef",
      gold600: "#a67d1b",
      gold500: "#d4af37",
      gold400: "#ecd06f",
      gold300: "#f3df96",
      gold100: "#fbf5df",
      surface: "#ffffff",
      bg: "#f3f2ee",
      text: "#151518",
      muted: "#57554d",
      border: "#dedad0",
      radius: "12px",
      shadow: "0 8px 24px rgba(12, 12, 14, 0.12)",
    },
  },
  {
    id: "andalusia_teal",
    nameEn: "Andalusia Teal & Clay",
    nameUr: "اندلسی ٹیل اور ٹیراکوٹا",
    mood: "Moorish Arch Palette",
    vars: {
      emerald950: "#062e33",
      emerald900: "#0b454c",
      emerald800: "#11616b",
      emerald700: "#1a7f8c",
      emerald100: "#dff2f4",
      emerald50: "#eff9fa",
      gold600: "#a54a2d",
      gold500: "#cb6643",
      gold400: "#e28868",
      gold300: "#ecb099",
      gold100: "#fbece6",
      surface: "#ffffff",
      bg: "#f3f7f7",
      text: "#10282b",
      muted: "#4a6568",
      border: "#cfe1e3",
      radius: "16px",
      shadow: "0 6px 20px rgba(11, 69, 76, 0.08)",
    },
  },
  {
    id: "moroccan_royal",
    nameEn: "Moroccan Royal Blue",
    nameUr: "مغربی شاہی نیلا",
    mood: "Fez Sapphire & Saffron",
    vars: {
      emerald950: "#0b1b3d",
      emerald900: "#122b61",
      emerald800: "#1c408c",
      emerald700: "#2857b5",
      emerald100: "#e3ebfc",
      emerald50: "#f1f5fe",
      gold600: "#b87f0e",
      gold500: "#e0a21c",
      gold400: "#f0be4d",
      gold300: "#f6d380",
      gold100: "#fef5dc",
      surface: "#ffffff",
      bg: "#f3f5fb",
      text: "#101c36",
      muted: "#4b5978",
      border: "#d4ddf0",
      radius: "16px",
      shadow: "0 6px 22px rgba(18, 43, 97, 0.09)",
    },
  },
  {
    id: "desert_sand",
    nameEn: "Desert Sand & Bronze",
    nameUr: "صحرائی ریت اور کانسی",
    mood: "Warm Hijaz Parchment",
    vars: {
      emerald950: "#2e1f14",
      emerald900: "#473020",
      emerald800: "#63432d",
      emerald700: "#855b3e",
      emerald100: "#f2e7dc",
      emerald50: "#f9f4ee",
      gold600: "#8f5e16",
      gold500: "#c2862d",
      gold400: "#dea959",
      gold300: "#ecc68b",
      gold100: "#fbf0de",
      surface: "#fffdf9",
      bg: "#f7f1e8",
      text: "#2b1e15",
      muted: "#6b5748",
      border: "#e3d6c6",
      radius: "18px",
      shadow: "0 6px 20px rgba(71, 48, 32, 0.09)",
    },
  },
  {
    id: "ottoman_crimson",
    nameEn: "Ottoman Crimson & Ivory",
    nameUr: "عثمانی سرخ اور گولڈ",
    mood: "Iznik Palace Heritage",
    vars: {
      emerald950: "#360d14",
      emerald900: "#541621",
      emerald800: "#781f2f",
      emerald700: "#9c2d41",
      emerald100: "#f7e4e7",
      emerald50: "#fcf2f4",
      gold600: "#a47a16",
      gold500: "#cea02c",
      gold400: "#e5be57",
      gold300: "#eed487",
      gold100: "#fbf3da",
      surface: "#ffffff",
      bg: "#f8f3f4",
      text: "#2e1217",
      muted: "#6e4b52",
      border: "#e6d3d6",
      radius: "14px",
      shadow: "0 6px 22px rgba(84, 22, 33, 0.09)",
    },
  },
  {
    id: "midnight_navy",
    nameEn: "Midnight Crescent Navy",
    nameUr: "ہلالی مڈنائٹ نیوی",
    mood: "Night Prayer Calm",
    vars: {
      emerald950: "#081224",
      emerald900: "#0f203d",
      emerald800: "#17305a",
      emerald700: "#244780",
      emerald100: "#e2eaf6",
      emerald50: "#f1f5fb",
      gold600: "#9e7c24",
      gold500: "#cca53f",
      gold400: "#e3c56d",
      gold300: "#edd895",
      gold100: "#faf4e1",
      surface: "#ffffff",
      bg: "#f1f4f9",
      text: "#0e1a2e",
      muted: "#4a5970",
      border: "#d3dce8",
      radius: "12px",
      shadow: "0 6px 20px rgba(15, 32, 61, 0.09)",
    },
  },
  {
    id: "olive_sage",
    nameEn: "Olive Grove Sage",
    nameUr: "زیتون اور ہنی سیج",
    mood: "Organic Minimalist",
    vars: {
      emerald950: "#1e2918",
      emerald900: "#2d3f24",
      emerald800: "#3f5732",
      emerald700: "#547343",
      emerald100: "#e6ede1",
      emerald50: "#f3f7f0",
      gold600: "#a37319",
      gold500: "#cf9929",
      gold400: "#e6b853",
      gold300: "#efd188",
      gold100: "#fcf3dd",
      surface: "#ffffff",
      bg: "#f4f6f1",
      text: "#1d2619",
      muted: "#53614c",
      border: "#d8e0d3",
      radius: "20px",
      shadow: "0 6px 20px rgba(45, 63, 36, 0.08)",
    },
  },
  {
    id: "persian_turquoise",
    nameEn: "Persian Turquoise & Cream",
    nameUr: "ایرانی فیروزی اور کریم",
    mood: "Dome Mosaic Vibrance",
    vars: {
      emerald950: "#05333d",
      emerald900: "#084c5b",
      emerald800: "#0c6b80",
      emerald700: "#128ca6",
      emerald100: "#dcf3f7",
      emerald50: "#effafd",
      gold600: "#a85a1c",
      gold500: "#d47c2e",
      gold400: "#eba05b",
      gold300: "#f3bf8a",
      gold100: "#fdf0e2",
      surface: "#ffffff",
      bg: "#f2f8f9",
      text: "#0b2a31",
      muted: "#44676f",
      border: "#cde3e7",
      radius: "18px",
      shadow: "0 6px 22px rgba(8, 76, 91, 0.09)",
    },
  },
  {
    id: "minimal_slate",
    nameEn: "Executive Slate & Emerald",
    nameUr: "ایگزیکٹو سلیٹ اور ایمرلڈ",
    mood: "Clean Modern SaaS",
    vars: {
      emerald950: "#0f172a",
      emerald900: "#1e293b",
      emerald800: "#334155",
      emerald700: "#475569",
      emerald100: "#e2e8f0",
      emerald50: "#f1f5f9",
      gold600: "#047857",
      gold500: "#10b981",
      gold400: "#34d399",
      gold300: "#6ee7b7",
      gold100: "#d1fae5",
      surface: "#ffffff",
      bg: "#f8fafc",
      text: "#0f172a",
      muted: "#475569",
      border: "#e2e8f0",
      radius: "10px",
      shadow: "0 4px 18px rgba(15, 23, 42, 0.06)",
    },
  },
  {
    id: "plum_pearl",
    nameEn: "Imperial Plum & Pearl",
    nameUr: "شاہی پلم اور پرل",
    mood: "Refined Royal Rose",
    vars: {
      emerald950: "#28112d",
      emerald900: "#3d1b45",
      emerald800: "#572863",
      emerald700: "#753985",
      emerald100: "#f1e6f4",
      emerald50: "#f8f2fa",
      gold600: "#a5646f",
      gold500: "#cf8692",
      gold400: "#e3aab3",
      gold300: "#efcbd1",
      gold100: "#fbf0f2",
      surface: "#ffffff",
      bg: "#f7f4f8",
      text: "#241128",
      muted: "#624b69",
      border: "#e1d5e6",
      radius: "18px",
      shadow: "0 6px 22px rgba(61, 27, 69, 0.09)",
    },
  },
];

export function getThemeTemplate(id?: string | null): ThemeTemplate {
  return THEME_TEMPLATES.find((t) => t.id === id) || THEME_TEMPLATES[0];
}

export function resolvePanelThemeId(
  branding: {
    themeTemplateId?: string | null;
    superAdminThemeId?: string | null;
    areaAdminThemeId?: string | null;
    webAppThemeId?: string | null;
    androidThemeId?: string | null;
  },
  panel: ThemePanelKey
): string {
  const override =
    panel === "super_admin"
      ? branding.superAdminThemeId
      : panel === "area_admin"
        ? branding.areaAdminThemeId
        : panel === "web_app"
          ? branding.webAppThemeId
          : branding.androidThemeId;
  return getThemeTemplate(override || branding.themeTemplateId).id;
}

export function applyThemeTemplate(id?: string | null): ThemeTemplate {
  const tpl = getThemeTemplate(id);
  const root = document.documentElement;
  const v = tpl.vars;
  root.setAttribute("data-theme-template", tpl.id);
  root.style.setProperty("--emerald-950", v.emerald950);
  root.style.setProperty("--emerald-900", v.emerald900);
  root.style.setProperty("--emerald-800", v.emerald800);
  root.style.setProperty("--emerald-700", v.emerald700);
  root.style.setProperty("--emerald-100", v.emerald100);
  root.style.setProperty("--emerald-50", v.emerald50);
  root.style.setProperty("--gold-600", v.gold600);
  root.style.setProperty("--gold-500", v.gold500);
  root.style.setProperty("--gold-400", v.gold400);
  root.style.setProperty("--gold-300", v.gold300);
  root.style.setProperty("--gold-100", v.gold100);
  root.style.setProperty("--surface", v.surface);
  root.style.setProperty("--bg", v.bg);
  root.style.setProperty("--text", v.text);
  root.style.setProperty("--muted", v.muted);
  root.style.setProperty("--border", v.border);
  root.style.setProperty("--radius", v.radius);
  root.style.setProperty("--shadow", v.shadow);
  return tpl;
}

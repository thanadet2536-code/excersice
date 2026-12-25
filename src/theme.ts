import type { ImageStyle, TextStyle, ViewStyle } from "react-native";

export interface AppColors {
  bg: string;
  card: string;
  cardSoft: string;
  line: string;
  ink: string;
  inkSoft: string;
  muted: string;
  onDark: string;
  onDarkSoft: string;
  deep: string;
  /** High-contrast brand accent text/icon color usable on card/cardSoft/bg in both light and dark modes */
  brandInk: string;
  teal: string;
  mint: string;
  lime: string;
  coral: string;
  coralSoft: string;
  cream: string;
  green: string;
  greenBg: string;
  blue: string;
  blueBg: string;
  amber: string;
  amberBg: string;
  red: string;
  redBg: string;
  overlay: string;
  heroBlob1: string;
  heroBlob2: string;
  track: string;
}

export const THAI_FONT_MAP = {
  "400": "NotoSansThai_400Regular",
  "500": "NotoSansThai_400Regular",
  "600": "NotoSansThai_600SemiBold",
  "700": "NotoSansThai_700Bold",
  "800": "NotoSansThai_800ExtraBold",
} as const;

export type ThaiFontWeight = keyof typeof THAI_FONT_MAP;

/**
 * Apply Noto Sans Thai static weight fontFamily once loaded.
 * Falls back cleanly to system fontWeight before expo-font finishes loading.
 */
export function thaiFont(weight: ThaiFontWeight, loaded: boolean): Pick<TextStyle, "fontFamily" | "fontWeight"> {
  if (!loaded) return { fontWeight: weight };
  return { fontFamily: THAI_FONT_MAP[weight] };
}

type NamedStyles = Record<string, ViewStyle | TextStyle | ImageStyle>;

/**
 * Maps fontWeight / fontSize text styles across a StyleSheet definition to
 * static Noto Sans Thai fontFamily faces (omitting fontWeight on Android so
 * bundled TTF weights render crisply without faux-bold synthesis).
 */
export function withThaiFonts<T extends NamedStyles>(styles: T, loaded = true): T {
  if (!loaded) return styles;
  const out = {} as Record<string, ViewStyle | TextStyle | ImageStyle>;
  for (const [key, raw] of Object.entries(styles)) {
    const st = raw as TextStyle;
    const fw = st.fontWeight ? String(st.fontWeight) : undefined;
    if (fw && fw in THAI_FONT_MAP) {
      const { fontWeight: _omit, ...rest } = st;
      out[key] = { ...rest, fontFamily: THAI_FONT_MAP[fw as ThaiFontWeight] };
    } else if (st.fontSize !== undefined && !st.fontFamily) {
      out[key] = { ...st, fontFamily: THAI_FONT_MAP["400"] };
    } else {
      out[key] = raw;
    }
  }
  return out as T;
}

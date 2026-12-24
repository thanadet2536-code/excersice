import type { TextStyle } from "react-native";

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

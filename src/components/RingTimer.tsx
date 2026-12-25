import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { withThaiFonts } from "../theme";

export interface RingTimerProps {
  progress: number;
  accentColor: string;
  trackColor: string;
  bgColor: string;
  mainText: string;
  topLabel?: string;
  bottomLabel?: string;
  textColor: string;
  mutedColor: string;
  size?: number;
  strokeWidth?: number;
  mainFontSize?: number;
}

export function RingTimer({
  progress,
  accentColor,
  trackColor,
  bgColor,
  mainText,
  topLabel,
  bottomLabel,
  textColor,
  mutedColor,
  size = 268,
  strokeWidth = 14,
  mainFontSize = 84,
}: RingTimerProps) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const center = size / 2;
  const radius = center - strokeWidth / 2 - 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - clamped);
  const innerSize = size - strokeWidth * 2 - 12;

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          fill={bgColor}
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        {clamped > 0 && (
          <Circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={accentColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            transform={`rotate(-90 ${center} ${center})`}
          />
        )}
      </Svg>
      <View style={[styles.center, { width: innerSize, height: innerSize }]}>
        {topLabel ? (
          <Text style={[styles.topLabel, { color: mutedColor }]} numberOfLines={1} adjustsFontSizeToFit>
            {topLabel}
          </Text>
        ) : null}
        <Text
          style={[
            styles.mainText,
            {
              color: textColor,
              fontSize: mainFontSize,
              lineHeight: mainFontSize + 10,
            },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.55}
        >
          {mainText}
        </Text>
        {bottomLabel ? (
          <Text style={[styles.bottomLabel, { color: mutedColor }]} numberOfLines={2}>
            {bottomLabel}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create(withThaiFonts({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  center: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  topLabel: {
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 2,
  },
  mainText: {
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    letterSpacing: -2,
    textAlign: "center",
  },
  bottomLabel: {
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 4,
    lineHeight: 19,
  },
}));

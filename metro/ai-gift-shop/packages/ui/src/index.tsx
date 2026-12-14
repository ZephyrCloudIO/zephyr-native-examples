// Expo's globals, for `process.env.EXPO_PUBLIC_DEMO_VERSION`, in every app that checks this file.
/// <reference types="expo/types" />
/**
 * The gift shop's design tokens and small UI helpers.
 *
 * Unlike @ai-gift-shop/contracts, this package isn't shared through Module Federation: each app
 * bundles its own copy. It holds no state and no React context (the color scheme comes from
 * React Native's `useColorScheme`, which is shared), so two copies behave the same, and each app
 * can take a new version of it without a Shell release.
 */
import React from 'react';
import {
  StyleSheet,
  Text,
  useColorScheme,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export type Theme = {
  dark: boolean;
  background: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  textMuted: string;
  border: string;
  accent: string;
  onAccent: string;
  success: string;
};

export const lightTheme: Theme = {
  dark: false,
  background: '#FFF7F2',
  surface: '#FFFFFF',
  surfaceMuted: '#FBEFEA',
  text: '#2B1B2E',
  textMuted: '#7A6A7D',
  border: '#F0E1E3',
  accent: '#F2547D',
  onAccent: '#FFFFFF',
  success: '#2E9E6A',
};

export const darkTheme: Theme = {
  dark: true,
  background: '#141016',
  surface: '#211B24',
  surfaceMuted: '#2B232F',
  text: '#F7EEF6',
  textMuted: '#A8999F',
  border: '#382E3B',
  accent: '#FF7096',
  onAccent: '#1B0F14',
  success: '#4CC38A',
};

// The auto demo's v3 (scripts/auto-demo.tsx) builds the Host with EXPO_PUBLIC_DEMO_THEME=yellow,
// so the fixed version looks different from v1 at a glance: dark yellow instead of pink.
const yellowLightTheme: Theme = {
  dark: false,
  background: '#F3DE8A',
  surface: '#FFF6D1',
  surfaceMuted: '#EBD06A',
  text: '#2E2400',
  textMuted: '#6B5A1E',
  border: '#DCC365',
  accent: '#8F6400',
  onAccent: '#FFFFFF',
  success: '#2E9E6A',
};

const yellowDarkTheme: Theme = {
  dark: true,
  background: '#2A2206',
  surface: '#3A2F0A',
  surfaceMuted: '#4A3C0E',
  text: '#FFF4CC',
  textMuted: '#C9B878',
  border: '#57471A',
  accent: '#E6B422',
  onAccent: '#231A00',
  success: '#4CC38A',
};

/** Follows the device's light/dark setting. */
export function useTheme(): Theme {
  const dark = useColorScheme() === 'dark';
  if (process.env.EXPO_PUBLIC_DEMO_THEME === 'yellow')
    return dark ? yellowDarkTheme : yellowLightTheme;
  return dark ? darkTheme : lightTheme;
}

/** Each app's color, used to outline what it renders when boundaries are shown. */
export const APP_COLORS = {
  gift_shell: '#64748B',
  gift_host: '#F2547D',
  gift_recommendations: '#8B5CF6',
} as const;

export type AppName = keyof typeof APP_COLORS;

/** Formats US cents as dollars, e.g. 1299 → "$12.99". */
export function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/**
 * The demo version this bundle was built as (`v1`, `v2`, `v3`), from `EXPO_PUBLIC_DEMO_VERSION`
 * at build time; undefined outside the demos' builds (scripts/lib/demo.ts). Expo inlines the value
 * into each app's own copy of this package, so every app reports its own version.
 */
export const DEMO_VERSION: string | undefined =
  process.env.EXPO_PUBLIC_DEMO_VERSION;

/**
 * The app's name and demo version in the app's color, so an update shows on screen. Renders
 * nothing outside the demo's builds.
 */
export function VersionBadge({
  app,
  style,
}: {
  app: AppName;
  style?: StyleProp<ViewStyle>;
}) {
  if (DEMO_VERSION === undefined) return null;
  return (
    <View style={[styles.badge, {backgroundColor: APP_COLORS[app]}, style]}>
      <Text style={styles.badgeApp}>{app}</Text>
      <Text style={styles.badgeVersion} testID={`${app}-version`}>
        {DEMO_VERSION}
      </Text>
    </View>
  );
}

type BoundaryFrameProps = {
  app: AppName;
  show: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/**
 * Outlines its children in an app's color and labels them with the app's name. The border is
 * always there and only changes color, so toggling it doesn't move the layout.
 */
export function BoundaryFrame({
  app,
  show,
  style,
  children,
}: BoundaryFrameProps) {
  const color = APP_COLORS[app];
  return (
    <View
      style={[styles.frame, show && {borderColor: color}, style]}
      testID={`${app}-boundary`}>
      {show && (
        <Text style={[styles.tag, {backgroundColor: color}]}>{app}</Text>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'transparent',
    borderRadius: 18,
  },
  tag: {
    position: 'absolute',
    top: -10,
    right: 12,
    zIndex: 1,
    color: 'white',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeApp: {color: 'white', fontSize: 11, fontWeight: '600', opacity: 0.85},
  badgeVersion: {color: 'white', fontSize: 13, fontWeight: '900'},
});

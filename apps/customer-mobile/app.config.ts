import type { ExpoConfig } from 'expo/config';

/**
 * Customer app config — Android-first. Free-only: no map SDK key or other paid service is
 * configured here.
 */
const config: ExpoConfig = {
  name: 'Soliton',
  slug: 'soliton-customer',
  scheme: 'soliton',
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  android: {
    package: 'com.soliton.customer',
    versionCode: 1,
    // The API URL is worked out at runtime in src/env.ts (Metro host → 10.0.2.2 → localhost).
    // Set EXPO_PUBLIC_API_BASE_URL only to override it (production, tunnel).
  },
  plugins: ['expo-router', 'expo-localization', 'expo-secure-store', 'expo-status-bar'],
  extra: {
    // Left undefined unless explicitly set, so src/env.ts can detect the dev machine's IP.
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL || undefined,
  },
};

export default config;

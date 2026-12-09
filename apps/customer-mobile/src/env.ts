import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Public, client-safe configuration only. Secrets never live in the mobile bundle.
 *
 * API base URL resolution, first match wins:
 *   1. EXPO_PUBLIC_API_BASE_URL (explicit override: production, tunnels, odd networks)
 *   2. In development: the host Metro is serving from (Constants.expoConfig.hostUri).
 *      That is the dev machine's LAN IP when the QR code is scanned on a phone, so the
 *      phone reaches the API on the same machine without any hand-edited IP.
 *   3. Android emulator fallback: 10.0.2.2 (the emulator's alias for the host machine).
 *   4. localhost (iOS simulator / web).
 */
const API_PORT = 3000;

function devHostFromMetro(): string | undefined {
  const hostUri = Constants.expoConfig?.hostUri; // e.g. "192.168.0.107:8081"
  if (!hostUri) return undefined;
  const host = hostUri.split(':')[0];
  // A tunnel host (*.exp.direct) serves Metro only, not the API.
  if (!host || host.endsWith('.exp.direct')) return undefined;
  return host;
}

function resolveApiBaseUrl(): string {
  const explicit = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');

  const extra = Constants.expoConfig?.extra?.apiBaseUrl as string | undefined;
  if (extra) return extra.replace(/\/+$/, '');

  if (__DEV__) {
    const host = devHostFromMetro();
    if (host && host !== 'localhost' && host !== '127.0.0.1') return `http://${host}:${API_PORT}`;
    if (Platform.OS === 'android') return `http://10.0.2.2:${API_PORT}`;
  }
  return `http://localhost:${API_PORT}`;
}

export const env = {
  apiBaseUrl: resolveApiBaseUrl(),
} as const;

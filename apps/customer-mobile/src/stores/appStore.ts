import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { ColorScheme } from '@soliton/design-tokens';
import type { SupportedLocale } from '@soliton/i18n';
import { DEFAULT_LOCALE } from '@soliton/i18n';
import * as SecureStore from 'expo-secure-store';

/** Extends the base ColorScheme with a 'system' option that follows the device preference. */
export type AppColorScheme = ColorScheme | 'system';

const secureStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

interface AppState {
  colorScheme: AppColorScheme;
  locale: SupportedLocale;
  reducedMotion: boolean;
  /**
   * Salons the customer has favourited. Stored on the device rather than server-side:
   * there is no favourites table, and a heart that only lives in component state (which
   * is what this was) silently forgets every time the screen unmounts.
   */
  savedSalonIds: string[];
  /** "Show Puff" (the user can hide the mascot entirely). */
  puffEnabled: boolean;
  /** "Quiet Puff": still frame, only essential lines. */
  puffQuiet: boolean;
  setColorScheme: (scheme: AppColorScheme) => void;
  setLocale: (locale: SupportedLocale) => void;
  setReducedMotion: (value: boolean) => void;
  toggleSavedSalon: (salonId: string) => void;
  setPuffEnabled: (value: boolean) => void;
  setPuffQuiet: (value: boolean) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      colorScheme: 'light' as AppColorScheme,
      locale: DEFAULT_LOCALE,
      reducedMotion: false,
      savedSalonIds: [],
      puffEnabled: true,
      puffQuiet: false,
      setPuffEnabled: (puffEnabled) => set({ puffEnabled }),
      setPuffQuiet: (puffQuiet) => set({ puffQuiet }),
      setColorScheme: (colorScheme) => set({ colorScheme }),
      setLocale: (locale) => set({ locale }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),
      toggleSavedSalon: (salonId) =>
        set((state) => ({
          savedSalonIds: state.savedSalonIds.includes(salonId)
            ? state.savedSalonIds.filter((id) => id !== salonId)
            : [...state.savedSalonIds, salonId],
        })),
    }),
    {
      name: 'soliton-app-prefs',
      storage: createJSONStorage(() => secureStorage),
      // v1: the green-on-white redesign. Earlier builds defaulted to dark, so a saved
      // 'dark' there was usually not a choice; move everyone to light once. Users can
      // still pick dark again in Settings.
      version: 1,
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<AppState>;
        return version < 1 ? { ...state, colorScheme: 'light' } : state;
      },
      partialize: (state) => ({
        colorScheme: state.colorScheme,
        locale: state.locale,
        savedSalonIds: state.savedSalonIds,
        puffEnabled: state.puffEnabled,
        puffQuiet: state.puffQuiet,
      }),
    },
  ),
);

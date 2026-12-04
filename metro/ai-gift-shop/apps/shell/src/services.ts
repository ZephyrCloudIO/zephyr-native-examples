import type {ShellServices} from '@ai-gift-shop/contracts';
import * as ExpoHaptics from 'expo-haptics';
import Storage from 'expo-sqlite/kv-store';
import ZephyrNativeCache from 'zephyr-native-cache';
import shellPackage from '../package.json';

/**
 * The Shell's native capabilities, behind the interfaces in @ai-gift-shop/contracts. The Host and
 * remotes never import expo-haptics, expo-sqlite or zephyr-native-cache, so the Shell can change
 * how it provides these without a new Host.
 */
export const shellServices: ShellServices = {
  haptics: {
    selection: () => void ExpoHaptics.selectionAsync(),
    success: () =>
      void ExpoHaptics.notificationAsync(
        ExpoHaptics.NotificationFeedbackType.Success,
      ),
    warning: () =>
      void ExpoHaptics.notificationAsync(
        ExpoHaptics.NotificationFeedbackType.Warning,
      ),
  },
  storage: {
    getItem: key => Storage.getItem(key),
    setItem: (key, value) => Storage.setItem(key, value),
    removeItem: key => Storage.removeItem(key),
  },
  updates: {
    check: async () => {
      const {checked, updated} = await ZephyrNativeCache.checkForUpdates();
      return {checked, updated};
    },
    reload: () => ZephyrNativeCache.reloadApp(),
  },
  dependencies: Object.entries(shellPackage.dependencies)
    .filter(([name]) => !name.startsWith('@ai-gift-shop/'))
    .map(([name, version]) => ({name, version})),
};

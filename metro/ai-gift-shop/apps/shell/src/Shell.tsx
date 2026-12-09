import {ShellServicesContext} from '@ai-gift-shop/contracts';
import {useTheme} from '@ai-gift-shop/ui';
import React from 'react';
import {
  ActivityIndicator,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {HostErrorBoundary} from './HostErrorBoundary';
import {shellServices} from './services';
import {UpdatePrompt} from './UpdatePrompt';

const Host = React.lazy(() => import('gift_host/App'));

/**
 * The store binary's only UI: it loads the Host and owns what has to sit above every bundle.
 *
 * - SafeAreaProvider: react-native-safe-area-context is shared from here, so the Host's
 *   navigators and the remotes read this provider's insets.
 * - ShellServicesContext: the native capabilities from services.ts.
 * - The status bar, following the device's light/dark setting.
 * - UpdatePrompt: asks to restart when a newer Host or remote has been downloaded.
 */
export default function Shell() {
  const theme = useTheme();
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="auto" />
      <ShellServicesContext value={shellServices}>
        <View style={[styles.screen, {backgroundColor: theme.background}]}>
          <HostErrorBoundary>
            <React.Suspense fallback={<HostLoading />}>
              <Host />
            </React.Suspense>
          </HostErrorBoundary>
        </View>
        <UpdatePrompt />
      </ShellServicesContext>
    </SafeAreaProvider>
  );
}

function HostLoading() {
  const theme = useTheme();
  return (
    <View style={styles.center} testID="shell-host-loading">
      <Text style={styles.gift}>🎁</Text>
      <ActivityIndicator color={theme.accent} />
      <Text style={[styles.title, {color: theme.text}]}>
        Unwrapping the shop…
      </Text>
      <Text style={[styles.caption, {color: theme.textMuted}]}>
        Loading gift_host
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8},
  gift: {fontSize: 48, marginBottom: 8},
  title: {fontSize: 17, fontWeight: '700'},
  caption: {fontSize: 13},
});

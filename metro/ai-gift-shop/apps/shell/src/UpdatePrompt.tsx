import {APP_COLORS, useTheme, type AppName} from '@ai-gift-shop/ui';
import React from 'react';
import {Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import ZephyrNativeCache, {
  getRegisteredCacheLayer,
  type UpdateAvailableEvent,
} from 'zephyr-native-cache';

/**
 * The app a downloaded bundle belongs to. Zephyr serves each application's environments and
 * versions from hostnames that carry the application's name, e.g.
 * `demo-ios-gift-recommendations-….zephyrcloud.app`.
 */
function appOf(bundleUrl: string): AppName | undefined {
  const hostname = /^https?:\/\/([^/?#]+)/.exec(bundleUrl)?.[1] ?? '';
  if (hostname.includes('gift-recommendations')) return 'gift_recommendations';
  if (hostname.includes('gift-host')) return 'gift_host';
  return undefined;
}

/**
 * Asks to restart when zephyr-native-cache has downloaded a newer version of the Host or the
 * remote. The cache checks their environments every 5 minutes (every 10 seconds in the demo's
 * build), and on Under the hood's Check for updates; a downloaded version applies on the next
 * load, so Restart reloads the JavaScript app. It lists every app with a version waiting, and
 * Later hides it until the next one arrives.
 *
 * It lives in the Shell so it still shows when the Host or the remote is broken.
 */
export function UpdatePrompt() {
  const theme = useTheme();
  const [apps, setApps] = React.useState<readonly AppName[]>([]);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    // index.js registers the cache before the Shell renders.
    const events = getRegisteredCacheLayer()?.events;
    if (events === undefined) return;
    const onUpdate = ({bundleUrl}: UpdateAvailableEvent) => {
      const app = appOf(bundleUrl);
      if (app !== undefined)
        setApps(current =>
          current.includes(app) ? current : [...current, app],
        );
      setOpen(true);
    };
    events.on('update:available', onUpdate);
    return () => events.off('update:available', onUpdate);
  }, []);

  return (
    <Modal
      transparent
      animationType="fade"
      visible={open}
      onRequestClose={() => setOpen(false)}>
      <View style={styles.backdrop}>
        <View
          style={[styles.card, {backgroundColor: theme.surface}]}
          testID="update-prompt">
          <Text style={styles.icon}>🎁</Text>
          <Text style={[styles.title, {color: theme.text}]}>
            A new version is ready
          </Text>
          <Text style={[styles.body, {color: theme.textMuted}]}>
            Restart the app to load it.
          </Text>
          {apps.length > 0 && (
            <View style={styles.apps}>
              {apps.map(app => (
                <Text
                  key={app}
                  testID={`update-prompt-${app}`}
                  style={[styles.app, {backgroundColor: APP_COLORS[app]}]}>
                  {app}
                </Text>
              ))}
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            testID="update-restart"
            onPress={() => ZephyrNativeCache.reloadApp()}
            style={({pressed}) => [
              styles.button,
              {backgroundColor: theme.accent, opacity: pressed ? 0.7 : 1},
            ]}>
            <Text style={[styles.buttonText, {color: theme.onAccent}]}>
              Restart now
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            testID="update-later"
            onPress={() => setOpen(false)}
            hitSlop={8}>
            <Text style={[styles.later, {color: theme.textMuted}]}>Later</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  card: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 10,
    padding: 24,
    borderRadius: 24,
  },
  icon: {fontSize: 40},
  title: {fontSize: 18, fontWeight: '800'},
  body: {fontSize: 14, textAlign: 'center'},
  apps: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  app: {
    color: 'white',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  button: {
    alignSelf: 'stretch',
    alignItems: 'center',
    marginTop: 6,
    paddingVertical: 13,
    borderRadius: 999,
  },
  buttonText: {fontSize: 15, fontWeight: '700'},
  later: {fontSize: 14, fontWeight: '600', paddingVertical: 4},
});

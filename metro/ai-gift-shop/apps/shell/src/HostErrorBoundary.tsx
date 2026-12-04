import {useTheme} from '@ai-gift-shop/ui';
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import ZephyrNativeCache from 'zephyr-native-cache';

type State = {error: Error | null};

/**
 * Catches a Host that fails to download or throws while rendering. Retry reloads the JavaScript
 * app, which also applies a `gift_host` override the Shell fetched from its Zephyr environment
 * during the failed launch: fixing that environment recovers a device stuck on a broken Host.
 */
export class HostErrorBoundary extends React.Component<
  React.PropsWithChildren,
  State
> {
  state: State = {error: null};

  static getDerivedStateFromError(error: Error): State {
    return {error};
  }

  componentDidCatch(error: Error) {
    console.error('[gift_shell] the Host failed to load', error);
  }

  render() {
    if (this.state.error === null) return this.props.children;
    return <HostFailed message={this.state.error.message} />;
  }
}

function HostFailed({message}: {message: string}) {
  const theme = useTheme();
  return (
    <View style={styles.center} testID="shell-host-error">
      <Text style={styles.icon}>🧸</Text>
      <Text style={[styles.title, {color: theme.text}]}>
        The shop couldn't load
      </Text>
      <Text style={[styles.message, {color: theme.textMuted}]}>{message}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => ZephyrNativeCache.reloadApp()}
        style={({pressed}) => [
          styles.button,
          {backgroundColor: theme.accent, opacity: pressed ? 0.7 : 1},
        ]}>
        <Text style={[styles.buttonText, {color: theme.onAccent}]}>Retry</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 10,
  },
  icon: {fontSize: 48},
  title: {fontSize: 18, fontWeight: '700'},
  message: {fontSize: 13, textAlign: 'center'},
  button: {
    marginTop: 12,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 999,
  },
  buttonText: {fontSize: 15, fontWeight: '700'},
});

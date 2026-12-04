import {useCatalog} from '@ai-gift-shop/contracts';
import {APP_COLORS, useTheme, type AppName} from '@ai-gift-shop/ui';
import {Image} from 'expo-image';
import React from 'react';
import {Animated, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

export type AddedMessage = {productId: string; origin: string; key: number};

/**
 * Confirms an add to cart and names the app it came from: `gift_host` for the Host's own
 * buttons, `gift_recommendations` when the remote called the Host's cart.
 */
export function AddedToast({message}: {message: AddedMessage | null}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const product = useCatalog().productById(message?.productId ?? '');
  const opacity = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (message === null) return;
    opacity.setValue(0);
    const animation = Animated.sequence([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.delay(1800),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [message, opacity]);

  if (message === null || product === undefined) return null;
  const color = APP_COLORS[message.origin as AppName] ?? theme.textMuted;
  return (
    <Animated.View
      pointerEvents="none"
      testID="added-toast"
      style={[
        styles.toast,
        {
          top: insets.top + 8,
          opacity,
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
      ]}>
      <Image source={product.image} style={styles.image} />
      <View style={styles.text}>
        <Text style={[styles.title, {color: theme.text}]} numberOfLines={1}>
          Added {product.name}
        </Text>
        <View style={styles.originRow}>
          <Text style={[styles.via, {color: theme.textMuted}]}>via</Text>
          <Text style={[styles.origin, {backgroundColor: color}]}>
            {message.origin}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 16,
    shadowOffset: {width: 0, height: 6},
    elevation: 6,
  },
  image: {width: 44, height: 44},
  text: {flex: 1, marginLeft: 10},
  title: {fontSize: 15, fontWeight: '700'},
  originRow: {flexDirection: 'row', alignItems: 'center', marginTop: 3, gap: 6},
  via: {fontSize: 12},
  origin: {
    color: 'white',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
});

import type {Product} from '@ai-gift-shop/contracts';
import {useTheme} from '@ai-gift-shop/ui';
import {Image} from 'expo-image';
import {StyleSheet, View, type StyleProp, type ViewStyle} from 'react-native';

/** A product's picture on a tile tinted with its provider's color. */
export function SquishTile({
  product,
  style,
}: {
  product: Product;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.tile,
        {backgroundColor: product.provider.color + (theme.dark ? '33' : '1F')},
        style,
      ]}>
      <Image
        source={product.image}
        style={styles.image}
        contentFit="contain"
        accessibilityLabel={product.name}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {borderRadius: 18, padding: '8%', aspectRatio: 1},
  image: {flex: 1},
});

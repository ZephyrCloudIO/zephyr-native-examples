import {useCart, type Product} from '@ai-gift-shop/contracts';
import {formatPrice, useTheme} from '@ai-gift-shop/ui';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {SquishTile} from './SquishTile';

export function ProductCard({
  product,
  onPress,
}: {
  product: Product;
  onPress(): void;
}) {
  const theme = useTheme();
  const cart = useCart();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      testID={`product-${product.id}`}
      style={({pressed}) => [
        styles.card,
        {backgroundColor: theme.surface, opacity: pressed ? 0.85 : 1},
      ]}>
      <SquishTile product={product} />
      <Text style={[styles.provider, {color: theme.textMuted}]}>
        {product.provider.name}
      </Text>
      <Text style={[styles.name, {color: theme.text}]} numberOfLines={2}>
        {product.name}
      </Text>
      <View style={styles.footer}>
        <Text style={[styles.price, {color: theme.text}]}>
          {formatPrice(product.price)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Add ${product.name} to cart`}
          testID={`add-${product.id}`}
          hitSlop={8}
          onPress={() => cart.add(product.id, 'gift_host')}
          style={({pressed}) => [
            styles.add,
            {backgroundColor: theme.accent, opacity: pressed ? 0.7 : 1},
          ]}>
          <Text style={[styles.addText, {color: theme.onAccent}]}>+</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {flex: 1, borderRadius: 22, padding: 10},
  provider: {
    marginTop: 10,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  name: {marginTop: 2, fontSize: 15, fontWeight: '700', minHeight: 38},
  footer: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  price: {fontSize: 15, fontWeight: '800'},
  add: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: {fontSize: 20, fontWeight: '800', marginTop: -2},
});

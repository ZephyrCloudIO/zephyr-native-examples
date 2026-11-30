import {useCart, useCatalog, useShellServices} from '@ai-gift-shop/contracts';
import {BoundaryFrame, formatPrice, useTheme} from '@ai-gift-shop/ui';
import {useNavigation} from '@react-navigation/native';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useBoundaries} from '../boundaries';
import {Recommendations} from '../components/Recommendations';
import {SquishTile} from '../components/SquishTile';
import type {RootNavigation} from '../navigation';

export function CartScreen() {
  const theme = useTheme();
  const cart = useCart();
  const catalog = useCatalog();
  const {haptics} = useShellServices();
  const navigation = useNavigation<RootNavigation>();
  const {show} = useBoundaries();
  const cartIds = cart.lines.map(line => line.productId);

  function checkout() {
    const summary = `${cart.count} squish${cart.count === 1 ? '' : 'es'} for ${formatPrice(cart.subtotal)}`;
    cart.clear();
    haptics.success();
    Alert.alert(
      'Order placed 🎉',
      `${summary}. This is a demo: nothing was charged.`,
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} testID="cart-screen">
      <BoundaryFrame app="gift_host" show={show} style={styles.frame}>
        {cart.lines.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>🛍️</Text>
            <Text style={[styles.emptyTitle, {color: theme.text}]}>
              Your cart is empty
            </Text>
            <Text style={[styles.emptyText, {color: theme.textMuted}]}>
              Every model deserves a squish.
            </Text>
          </View>
        ) : (
          <View style={styles.lines}>
            {cart.lines.map(line => {
              const product = catalog.productById(line.productId);
              if (product === undefined) return null;
              return (
                <View
                  key={line.productId}
                  style={[styles.line, {backgroundColor: theme.surface}]}
                  testID={`cart-line-${product.id}`}>
                  <Pressable
                    onPress={() =>
                      navigation.push('Product', {productId: product.id})
                    }>
                    <SquishTile product={product} style={styles.thumb} />
                  </Pressable>
                  <View style={styles.lineBody}>
                    <Text
                      style={[styles.lineName, {color: theme.text}]}
                      numberOfLines={1}>
                      {product.name}
                    </Text>
                    <Text style={[styles.linePrice, {color: theme.textMuted}]}>
                      {formatPrice(product.price)} each
                    </Text>
                    <View style={styles.stepper}>
                      <StepButton
                        label="−"
                        accessibilityLabel={`One fewer ${product.name}`}
                        onPress={() =>
                          cart.setQuantity(product.id, line.quantity - 1)
                        }
                      />
                      <Text style={[styles.quantity, {color: theme.text}]}>
                        {line.quantity}
                      </Text>
                      <StepButton
                        label="+"
                        accessibilityLabel={`One more ${product.name}`}
                        onPress={() =>
                          cart.setQuantity(product.id, line.quantity + 1)
                        }
                      />
                    </View>
                  </View>
                  <Text style={[styles.lineTotal, {color: theme.text}]}>
                    {formatPrice(product.price * line.quantity)}
                  </Text>
                </View>
              );
            })}
            <View style={[styles.summary, {backgroundColor: theme.surface}]}>
              <Text style={[styles.summaryLabel, {color: theme.textMuted}]}>
                Subtotal · {cart.count} squish{cart.count === 1 ? '' : 'es'}
              </Text>
              <Text
                style={[styles.summaryValue, {color: theme.text}]}
                testID="cart-subtotal">
                {formatPrice(cart.subtotal)}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              testID="cart-checkout"
              onPress={checkout}
              style={({pressed}) => [
                styles.checkout,
                {backgroundColor: theme.accent, opacity: pressed ? 0.8 : 1},
              ]}>
              <Text style={[styles.checkoutText, {color: theme.onAccent}]}>
                Checkout
              </Text>
            </Pressable>
          </View>
        )}

        <Recommendations
          productId={cartIds.at(-1)}
          excludeProductIds={cartIds}
          title={
            cartIds.length === 0
              ? 'Crowd favourites'
              : 'Complete the collection'
          }
        />
      </BoundaryFrame>
    </ScrollView>
  );
}

function StepButton({
  label,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  accessibilityLabel: string;
  onPress(): void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
      onPress={onPress}
      style={({pressed}) => [
        styles.step,
        {backgroundColor: theme.surfaceMuted, opacity: pressed ? 0.6 : 1},
      ]}>
      <Text style={[styles.stepText, {color: theme.text}]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {paddingBottom: 24},
  frame: {margin: 4, marginTop: 14},
  empty: {alignItems: 'center', paddingVertical: 40, gap: 6},
  emptyIcon: {fontSize: 48},
  emptyTitle: {fontSize: 20, fontWeight: '800'},
  emptyText: {fontSize: 15},
  lines: {padding: 12, gap: 10},
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    padding: 10,
  },
  thumb: {width: 72, borderRadius: 14},
  lineBody: {flex: 1, marginLeft: 12},
  lineName: {fontSize: 15, fontWeight: '700'},
  linePrice: {marginTop: 2, fontSize: 13},
  stepper: {flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8},
  step: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {fontSize: 17, fontWeight: '800'},
  quantity: {
    fontSize: 15,
    fontWeight: '700',
    minWidth: 16,
    textAlign: 'center',
  },
  lineTotal: {fontSize: 15, fontWeight: '800', marginLeft: 8},
  summary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 18,
    padding: 16,
    marginTop: 4,
  },
  summaryLabel: {fontSize: 14, fontWeight: '600'},
  summaryValue: {fontSize: 20, fontWeight: '900'},
  checkout: {alignItems: 'center', paddingVertical: 15, borderRadius: 999},
  checkoutText: {fontSize: 16, fontWeight: '800'},
});

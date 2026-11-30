import {useCart, useCatalog} from '@ai-gift-shop/contracts';
import {BoundaryFrame, formatPrice, useTheme} from '@ai-gift-shop/ui';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useBoundaries} from '../boundaries';
import {Recommendations} from '../components/Recommendations';
import {SquishTile} from '../components/SquishTile';
import type {RootStackParamList} from '../navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Product'>;

export function ProductScreen({route}: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const cart = useCart();
  const {show} = useBoundaries();
  const product = useCatalog().productById(route.params.productId);
  if (product === undefined)
    return (
      <View style={styles.missing}>
        <Text style={{color: theme.textMuted}}>This squish has sold out.</Text>
      </View>
    );
  const inCart =
    cart.lines.find(line => line.productId === product.id)?.quantity ?? 0;
  return (
    <ScrollView
      contentContainerStyle={{paddingBottom: insets.bottom + 24}}
      testID="product-screen">
      <BoundaryFrame app="gift_host" show={show} style={styles.frame}>
        {/* Padding on a wrapper: Yoga subtracts a margin twice from an aspect-ratio child. */}
        <View style={styles.hero}>
          <SquishTile product={product} />
        </View>
        <View style={styles.body}>
          <View
            style={[
              styles.provider,
              {backgroundColor: product.provider.color + '26'},
            ]}>
            <View
              style={[styles.dot, {backgroundColor: product.provider.color}]}
            />
            <Text style={[styles.providerName, {color: theme.text}]}>
              {product.provider.name}
            </Text>
          </View>
          <Text style={[styles.name, {color: theme.text}]}>{product.name}</Text>
          <Text style={[styles.tagline, {color: theme.textMuted}]}>
            {product.tagline}
          </Text>
          <Text style={[styles.price, {color: theme.text}]}>
            {formatPrice(product.price)}
          </Text>

          <View style={styles.stats}>
            <Stat label="Squishiness">
              <View style={styles.meter}>
                {[1, 2, 3, 4, 5].map(level => (
                  <View
                    key={level}
                    style={[
                      styles.meterDot,
                      {
                        backgroundColor:
                          level <= product.squishiness
                            ? theme.accent
                            : theme.border,
                      },
                    ]}
                  />
                ))}
              </View>
            </Stat>
            <Stat label="Slow rise">
              <Text style={[styles.statValue, {color: theme.text}]}>
                {product.slowRiseSeconds}s
              </Text>
            </Stat>
          </View>

          <View style={styles.traits}>
            {product.traits.map(trait => (
              <Text
                key={trait}
                style={[
                  styles.trait,
                  {color: theme.text, backgroundColor: theme.surfaceMuted},
                ]}>
                {trait}
              </Text>
            ))}
          </View>

          <Text style={[styles.description, {color: theme.text}]}>
            {product.description}
          </Text>

          <Pressable
            accessibilityRole="button"
            testID="product-add"
            onPress={() => cart.add(product.id, 'gift_host')}
            style={({pressed}) => [
              styles.addButton,
              {backgroundColor: theme.accent, opacity: pressed ? 0.8 : 1},
            ]}>
            <Text style={[styles.addText, {color: theme.onAccent}]}>
              Add to cart · {formatPrice(product.price)}
            </Text>
          </Pressable>
          {inCart > 0 && (
            <Text style={[styles.inCart, {color: theme.success}]}>
              {inCart} in your cart
            </Text>
          )}
        </View>

        <Recommendations productId={product.id} title="You might also like" />
      </BoundaryFrame>
    </ScrollView>
  );
}

function Stat({label, children}: {label: string; children: React.ReactNode}) {
  const theme = useTheme();
  return (
    <View style={[styles.stat, {backgroundColor: theme.surface}]}>
      <Text style={[styles.statLabel, {color: theme.textMuted}]}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  missing: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  frame: {margin: 4, marginTop: 14, paddingBottom: 8},
  hero: {padding: 12},
  body: {paddingHorizontal: 16, paddingBottom: 12},
  provider: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  dot: {width: 8, height: 8, borderRadius: 4},
  providerName: {fontSize: 12, fontWeight: '700'},
  name: {marginTop: 10, fontSize: 28, fontWeight: '900'},
  tagline: {marginTop: 4, fontSize: 16},
  price: {marginTop: 10, fontSize: 24, fontWeight: '800'},
  stats: {flexDirection: 'row', gap: 12, marginTop: 16},
  stat: {flex: 1, borderRadius: 16, padding: 12, gap: 6},
  statLabel: {fontSize: 12, fontWeight: '600'},
  statValue: {fontSize: 18, fontWeight: '800'},
  meter: {flexDirection: 'row', gap: 4, paddingVertical: 5},
  meterDot: {width: 14, height: 14, borderRadius: 7},
  traits: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14},
  trait: {
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  description: {marginTop: 16, fontSize: 15, lineHeight: 22},
  addButton: {
    marginTop: 20,
    alignItems: 'center',
    paddingVertical: 15,
    borderRadius: 999,
  },
  addText: {fontSize: 16, fontWeight: '800'},
  inCart: {marginTop: 8, textAlign: 'center', fontSize: 13, fontWeight: '600'},
});

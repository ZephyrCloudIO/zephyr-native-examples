import {
  useCart,
  useCatalog,
  type RecommendationsProps,
} from '@ai-gift-shop/contracts';
import {
  APP_COLORS,
  BoundaryFrame,
  DEMO_VERSION,
  formatPrice,
  useTheme,
  VersionBadge,
} from '@ai-gift-shop/ui';
import {Image} from 'expo-image';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {recommend} from './rank';

/**
 * How many squishes to show. `ZE_PUBLIC_RECOMMENDATIONS_LIMIT` on this remote's Zephyr environment
 * changes it without a new build.
 */
function recommendationLimit(): number {
  const limit = Number(process.env.ZE_PUBLIC_RECOMMENDATIONS_LIMIT);
  return Number.isInteger(limit) && limit > 0 ? limit : 4;
}

/**
 * `gift_recommendations/Recommendations`: a carousel of squishes to buy next.
 *
 * Everything it needs crosses the boundary through the contract: the catalog and the cart come
 * from the Host's contexts, the anchor product and the select callback come as props. Adding to
 * the cart calls the Host's cart, tagged with this app's name.
 */
export default function Recommendations({
  productId,
  excludeProductIds = [],
  title,
  onSelectProduct,
  showBoundary,
}: RecommendationsProps) {
  // The demo's broken release (scripts/demo.tsx): v2 throws while rendering, and the Host's
  // error boundary shows the failure where the carousel would be.
  if (DEMO_VERSION === 'v2')
    throw new Error(
      "gift_recommendations v2 ranked squishes by a rating the catalog doesn't have",
    );
  const theme = useTheme();
  const catalog = useCatalog();
  const cart = useCart();
  const anchor =
    productId === undefined ? undefined : catalog.productById(productId);
  const recommendations = recommend(
    catalog.products,
    anchor,
    new Set(excludeProductIds),
    recommendationLimit(),
  );
  if (recommendations.length === 0) return null;

  return (
    <BoundaryFrame app="gift_recommendations" show={showBoundary}>
      <View style={styles.body} testID="gift_recommendations">
        <View style={styles.header}>
          <Text style={[styles.title, {color: theme.text}]}>{title}</Text>
          <VersionBadge app="gift_recommendations" />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}>
          {recommendations.map(({product, reason}) => (
            <Pressable
              key={product.id}
              accessibilityRole="button"
              testID={`recommendation-${product.id}`}
              onPress={() => onSelectProduct(product.id)}
              style={({pressed}) => [
                styles.card,
                {backgroundColor: theme.surface, opacity: pressed ? 0.85 : 1},
              ]}>
              <View
                style={[
                  styles.tile,
                  {
                    backgroundColor:
                      product.provider.color + (theme.dark ? '33' : '1F'),
                  },
                ]}>
                <Image
                  source={product.image}
                  style={styles.image}
                  contentFit="contain"
                />
              </View>
              <Text
                style={[
                  styles.reason,
                  {color: APP_COLORS.gift_recommendations},
                ]}>
                {reason}
              </Text>
              <Text
                style={[styles.name, {color: theme.text}]}
                numberOfLines={1}>
                {product.name}
              </Text>
              <View style={styles.footer}>
                <Text style={[styles.price, {color: theme.text}]}>
                  {formatPrice(product.price)}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${product.name} to cart`}
                  testID={`recommendation-add-${product.id}`}
                  hitSlop={8}
                  onPress={() => cart.add(product.id, 'gift_recommendations')}
                  style={({pressed}) => [
                    styles.add,
                    {
                      backgroundColor: APP_COLORS.gift_recommendations,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}>
                  <Text style={styles.addText}>+</Text>
                </Pressable>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </BoundaryFrame>
  );
}

const styles = StyleSheet.create({
  body: {paddingVertical: 14},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginHorizontal: 14,
  },
  title: {flexShrink: 1, fontSize: 18, fontWeight: '800'},
  // Cards are 210pt tall; the Host's placeholder holds the same height (226 with padding).
  row: {paddingHorizontal: 14, paddingVertical: 8, gap: 12},
  card: {width: 148, height: 210, borderRadius: 18, padding: 8},
  tile: {height: 112, borderRadius: 14, padding: 10},
  image: {flex: 1},
  reason: {marginTop: 8, fontSize: 11, fontWeight: '700'},
  name: {marginTop: 2, fontSize: 14, fontWeight: '700'},
  footer: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  price: {fontSize: 14, fontWeight: '800'},
  add: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: {color: 'white', fontSize: 18, fontWeight: '800', marginTop: -2},
});

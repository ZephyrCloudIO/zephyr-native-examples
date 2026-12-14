import {useCatalog, type Product} from '@ai-gift-shop/contracts';
import {
  BoundaryFrame,
  DEMO_VERSION,
  useTheme,
  VersionBadge,
} from '@ai-gift-shop/ui';
import {useNavigation} from '@react-navigation/native';
import React from 'react';
import {FlatList, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useBoundaries} from '../boundaries';
import {ProductCard} from '../components/ProductCard';
import type {RootNavigation} from '../navigation';

/**
 * The Shop tab: the hero and the catalog. A catalog that throws while rendering is caught here,
 * so the hero, the tab bar and the other tabs stay up around an error card.
 */
export function ShopScreen() {
  const insets = useSafeAreaInsets();
  const {show} = useBoundaries();
  return (
    <BoundaryFrame
      app="gift_host"
      show={show}
      style={[styles.frame, {marginTop: insets.top + 10}]}>
      <CatalogErrorBoundary>
        <CatalogGrid />
      </CatalogErrorBoundary>
    </BoundaryFrame>
  );
}

function CatalogGrid() {
  // The auto demo's broken release (scripts/auto-demo.tsx): its v2 build sets
  // EXPO_PUBLIC_DEMO_BREAK=catalog, and the catalog throws while rendering.
  if (process.env.EXPO_PUBLIC_DEMO_BREAK === 'catalog')
    throw new Error(
      `gift_host ${DEMO_VERSION} sorts the squishes by a stock count the catalog doesn't have`,
    );
  const navigation = useNavigation<RootNavigation>();
  const {products} = useCatalog();
  // An odd last product would stretch across both columns; an empty cell keeps it to one.
  const cells: (Product | null)[] =
    products.length % 2 === 0 ? [...products] : [...products, null];
  return (
    <FlatList
      data={cells}
      keyExtractor={product => product?.id ?? 'filler'}
      numColumns={2}
      columnWrapperStyle={styles.row}
      contentContainerStyle={styles.content}
      ListHeaderComponent={<Hero />}
      renderItem={({item}) =>
        item === null ? (
          <View style={styles.filler} />
        ) : (
          <ProductCard
            product={item}
            onPress={() => navigation.push('Product', {productId: item.id})}
          />
        )
      }
    />
  );
}

function Hero() {
  const theme = useTheme();
  return (
    <View style={styles.hero}>
      <VersionBadge app="gift_host" style={styles.version} />
      <Text style={[styles.kicker, {color: theme.accent}]}>
        Squishes from the AI labs
      </Text>
      <Text style={[styles.title, {color: theme.text}]}>The AI Gift Shop</Text>
      <Text style={[styles.subtitle, {color: theme.textMuted}]}>
        Soft, squeezable mascots for the model maximalist in your life.
      </Text>
      {process.env.ZE_PUBLIC_SHOP_BANNER ? (
        <Text
          testID="shop-banner"
          style={[
            styles.banner,
            {backgroundColor: theme.accent, color: theme.onAccent},
          ]}>
          {process.env.ZE_PUBLIC_SHOP_BANNER}
        </Text>
      ) : null}
    </View>
  );
}

class CatalogErrorBoundary extends React.Component<
  React.PropsWithChildren,
  {error: Error | null}
> {
  state: {error: Error | null} = {error: null};

  static getDerivedStateFromError(error: Error) {
    return {error};
  }

  componentDidCatch(error: Error) {
    console.error('[gift_host] the catalog failed', error);
  }

  render() {
    return this.state.error === null ? (
      this.props.children
    ) : (
      <CatalogFailed error={this.state.error} />
    );
  }
}

/** The hero as usual, and the error where the squishes would be. */
function CatalogFailed({error}: {error: Error}) {
  const theme = useTheme();
  return (
    <View style={styles.content}>
      <Hero />
      <View
        style={[styles.failed, {backgroundColor: theme.surfaceMuted}]}
        testID="catalog-failed">
        <Text style={styles.failedIcon}>⚠️</Text>
        <Text style={[styles.failedTitle, {color: theme.text}]}>
          The catalog failed to load
        </Text>
        <Text
          style={[styles.failedMessage, {color: theme.textMuted}]}
          numberOfLines={4}
          testID="catalog-error">
          {error.message}
        </Text>
        <Text style={[styles.failedMessage, {color: theme.textMuted}]}>
          The rest of the shop keeps working.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {flex: 1, margin: 4},
  filler: {flex: 1},
  content: {padding: 12, paddingBottom: 24, gap: 12},
  row: {gap: 12},
  hero: {paddingHorizontal: 4, paddingBottom: 8},
  // The demo's version badge (VersionBadge), above the kicker.
  version: {marginBottom: 10},
  kicker: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  title: {marginTop: 4, fontSize: 32, fontWeight: '900'},
  subtitle: {marginTop: 6, fontSize: 15, lineHeight: 21},
  // ZE_PUBLIC_SHOP_BANNER, set on gift-host's Zephyr environment.
  banner: {
    alignSelf: 'flex-start',
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 13,
    fontWeight: '700',
  },
  failed: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 40,
    borderRadius: 22,
  },
  failedIcon: {fontSize: 40},
  failedTitle: {fontSize: 17, fontWeight: '800'},
  failedMessage: {fontSize: 13, lineHeight: 18, textAlign: 'center'},
});

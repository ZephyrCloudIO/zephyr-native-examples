import {useCatalog, type Product} from '@ai-gift-shop/contracts';
import {BoundaryFrame, useTheme} from '@ai-gift-shop/ui';
import {useNavigation} from '@react-navigation/native';
import {FlatList, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useBoundaries} from '../boundaries';
import {ProductCard} from '../components/ProductCard';
import type {RootNavigation} from '../navigation';

export function ShopScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<RootNavigation>();
  const {products} = useCatalog();
  const {show} = useBoundaries();
  // An odd last product would stretch across both columns; an empty cell keeps it to one.
  const cells: (Product | null)[] =
    products.length % 2 === 0 ? [...products] : [...products, null];
  return (
    <BoundaryFrame
      app="gift_host"
      show={show}
      style={[styles.frame, {marginTop: insets.top + 10}]}>
      <FlatList
        data={cells}
        keyExtractor={product => product?.id ?? 'filler'}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.hero}>
            <Text style={[styles.kicker, {color: theme.accent}]}>
              Squishes from the AI labs
            </Text>
            <Text style={[styles.title, {color: theme.text}]}>
              The AI Gift Shop
            </Text>
            <Text style={[styles.subtitle, {color: theme.textMuted}]}>
              Soft, squeezable mascots for the model maximalist in your life.
            </Text>
          </View>
        }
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
    </BoundaryFrame>
  );
}

const styles = StyleSheet.create({
  frame: {flex: 1, margin: 4},
  filler: {flex: 1},
  content: {padding: 12, paddingBottom: 24, gap: 12},
  row: {gap: 12},
  hero: {paddingHorizontal: 4, paddingBottom: 8},
  kicker: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  title: {marginTop: 4, fontSize: 32, fontWeight: '900'},
  subtitle: {marginTop: 6, fontSize: 15, lineHeight: 21},
});

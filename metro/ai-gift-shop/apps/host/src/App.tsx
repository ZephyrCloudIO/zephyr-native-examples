import {CatalogContext, useCart} from '@ai-gift-shop/contracts';
import {useTheme, type Theme} from '@ai-gift-shop/ui';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  type Theme as NavigationTheme,
} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {BoundariesContext} from './boundaries';
import {CartProvider} from './cart/CartProvider';
import {catalog} from './catalog/catalog';
import {AddedToast, type AddedMessage} from './components/AddedToast';
import type {RootStackParamList, TabParamList} from './navigation';
import {CartScreen} from './screens/CartScreen';
import {ProductScreen} from './screens/ProductScreen';
import {ShopScreen} from './screens/ShopScreen';
import {UnderTheHoodScreen} from './screens/UnderTheHoodScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<TabParamList>();

/**
 * `gift_host/App`, the whole shop UI. The Shell renders it inside its SafeAreaProvider and
 * ShellServicesContext; the Host adds the catalog, the cart and navigation for everything below.
 */
export default function App() {
  const theme = useTheme();
  const [showBoundaries, setShowBoundaries] = React.useState(false);
  const [added, setAdded] = React.useState<AddedMessage | null>(null);
  const onAdd = React.useCallback(
    (productId: string, origin: string) =>
      setAdded({productId, origin, key: Date.now()}),
    [],
  );
  const boundaries = React.useMemo(
    () => ({show: showBoundaries, setShow: setShowBoundaries}),
    [showBoundaries],
  );

  return (
    <CatalogContext value={catalog}>
      <CartProvider catalog={catalog} onAdd={onAdd}>
        <BoundariesContext value={boundaries}>
          <View style={styles.flex}>
            <NavigationContainer theme={navigationTheme(theme)}>
              <Stack.Navigator>
                <Stack.Screen
                  name="Tabs"
                  component={TabScreens}
                  options={{headerShown: false}}
                />
                <Stack.Screen
                  name="Product"
                  component={ProductScreen}
                  options={{title: '', headerBackTitle: 'Back'}}
                />
              </Stack.Navigator>
            </NavigationContainer>
            <AddedToast message={added} />
          </View>
        </BoundariesContext>
      </CartProvider>
    </CatalogContext>
  );
}

function TabScreens() {
  const {count} = useCart();
  return (
    <Tabs.Navigator screenOptions={{tabBarLabelStyle: styles.tabLabel}}>
      <Tabs.Screen
        name="Shop"
        component={ShopScreen}
        options={{
          headerShown: false,
          tabBarButtonTestID: 'tab-shop',
          tabBarIcon: ({focused}) => <TabIcon glyph="🧸" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="Cart"
        component={CartScreen}
        options={{
          tabBarBadge: count > 0 ? count : undefined,
          tabBarButtonTestID: 'tab-cart',
          tabBarIcon: ({focused}) => <TabIcon glyph="🛒" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="UnderTheHood"
        component={UnderTheHoodScreen}
        options={{
          title: 'Under the hood',
          tabBarButtonTestID: 'tab-under-the-hood',
          tabBarIcon: ({focused}) => <TabIcon glyph="🔧" focused={focused} />,
        }}
      />
    </Tabs.Navigator>
  );
}

function TabIcon({glyph, focused}: {glyph: string; focused: boolean}) {
  return (
    <Text style={[styles.tabIcon, {opacity: focused ? 1 : 0.45}]}>{glyph}</Text>
  );
}

function navigationTheme(theme: Theme): NavigationTheme {
  const base = theme.dark ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: theme.accent,
      background: theme.background,
      card: theme.surface,
      text: theme.text,
      border: theme.border,
      notification: theme.accent,
    },
  };
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  tabLabel: {fontWeight: '600'},
  tabIcon: {fontSize: 20},
});

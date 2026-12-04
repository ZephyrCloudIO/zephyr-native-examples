import type {NavigatorScreenParams} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';

export type TabParamList = {
  Shop: undefined;
  Cart: undefined;
  UnderTheHood: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList>;
  Product: {productId: string};
};

export type RootNavigation = NativeStackNavigationProp<RootStackParamList>;

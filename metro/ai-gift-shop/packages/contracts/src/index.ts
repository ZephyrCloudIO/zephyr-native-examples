/**
 * The contract between the Shell, the Host and the recommendations remote.
 *
 * This package is shared as a Module Federation singleton that the Shell provides, so every
 * bundle gets the same module instance. That matters for the React contexts below: a context
 * only reaches a consumer created from the same `createContext` object, so a copy bundled into
 * the Host or a remote would never see the Shell's provider.
 *
 * Because the Shell provides it, this package ships with the store binary. Keep its runtime
 * part small and stable (contexts and hooks); types are erased at build time and evolve freely.
 */
import {createContext, useContext, type ComponentType} from 'react';

// ---------------------------------------------------------------------------------------------
// Shell → everyone: native capabilities.
// ---------------------------------------------------------------------------------------------

/** Async key/value storage. The Shell backs it with expo-sqlite's kv-store. */
export type KeyValueStore = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

/** Haptic feedback. The Shell backs it with expo-haptics. */
export type Haptics = {
  selection(): void;
  success(): void;
  warning(): void;
};

/** A package the Shell binary links, as listed in the Shell's package.json. */
export type ShellDependency = {name: string; version: string};

/** The outcome of an update check. */
export type UpdateCheck = {
  /** Loaded bundles whose environment was checked. */
  checked: number;
  /** Bundles with a newer version downloaded, which apply on the next reload. */
  updated: number;
};

/** Over-the-air updates of the Host and remotes. The Shell backs it with zephyr-native-cache. */
export type Updates = {
  /** Downloads newer versions of the bundles this app has loaded. */
  check(): Promise<UpdateCheck>;
  /** Restarts the JavaScript app without closing it, applying downloaded updates. */
  reload(): void;
};

/**
 * What the Shell hands every bundle. The Host and remotes depend on these interfaces, not on
 * expo-haptics, expo-sqlite or zephyr-native-cache: those native modules stay a Shell decision,
 * and a bundle built against this contract runs on any Shell that provides it.
 */
export type ShellServices = {
  haptics: Haptics;
  storage: KeyValueStore;
  updates: Updates;
  /** The packages this binary was built with. */
  dependencies: readonly ShellDependency[];
};

export const ShellServicesContext = createContext<ShellServices | null>(null);

export function useShellServices(): ShellServices {
  const services = useContext(ShellServicesContext);
  if (services === null)
    throw new Error('useShellServices() must render inside the Shell.');
  return services;
}

// ---------------------------------------------------------------------------------------------
// Host → remotes: the catalog and the cart.
// ---------------------------------------------------------------------------------------------

export type ProviderId =
  'openai' | 'anthropic' | 'google' | 'meta' | 'xai' | 'mistral' | 'deepseek';

export type Provider = {id: ProviderId; name: string; color: string};

/** One squish on sale. */
export type Product = {
  id: string;
  name: string;
  provider: Provider;
  /** Price in US cents. */
  price: number;
  tagline: string;
  description: string;
  /** 1 (firm) to 5 (melts in your hand). */
  squishiness: number;
  /** Seconds a squeezed squish takes to rise back. */
  slowRiseSeconds: number;
  /** Shared traits drive the remote's recommendations, e.g. "glow", "jumbo". */
  traits: readonly string[];
  /** A data URI; see the Host's README section on images. */
  image: string;
};

export type Catalog = {
  products: readonly Product[];
  productById(id: string): Product | undefined;
};

export const CatalogContext = createContext<Catalog | null>(null);

export function useCatalog(): Catalog {
  const catalog = useContext(CatalogContext);
  if (catalog === null)
    throw new Error('useCatalog() must render inside the Host.');
  return catalog;
}

export type CartLine = {productId: string; quantity: number};

export type Cart = {
  lines: readonly CartLine[];
  /** Total number of squishes. */
  count: number;
  /** In US cents. */
  subtotal: number;
  /**
   * Adds one of a product. `origin` names the app whose UI the shopper tapped, so the Host can
   * show which side of a boundary the call came from.
   */
  add(productId: string, origin: string): void;
  setQuantity(productId: string, quantity: number): void;
  clear(): void;
};

export const CartContext = createContext<Cart | null>(null);

export function useCart(): Cart {
  const cart = useContext(CartContext);
  if (cart === null) throw new Error('useCart() must render inside the Host.');
  return cart;
}

// ---------------------------------------------------------------------------------------------
// Module Federation entry points. The consumer side declares these modules with these types.
// ---------------------------------------------------------------------------------------------

/** `gift_host/App`, which the Shell renders. */
export type HostAppModule = {default: ComponentType};

/**
 * Props of `gift_recommendations/Recommendations`. Per-placement inputs and callbacks travel as
 * props; app-wide state (catalog, cart, Shell services) comes from the contexts above.
 * Navigation stays in the Host: the remote reports a selection and never imports a navigator.
 */
export type RecommendationsProps = {
  /** The product to recommend around; without one, the remote picks crowd favourites. */
  productId?: string;
  /** Products not to recommend, such as the ones already in the cart. */
  excludeProductIds?: readonly string[];
  title: string;
  onSelectProduct(productId: string): void;
  /** Outline the remote's area and label it with its app name. */
  showBoundary: boolean;
};

export type RecommendationsModule = {
  default: ComponentType<RecommendationsProps>;
};

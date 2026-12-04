import {
  CartContext,
  useShellServices,
  type Cart,
  type CartLine,
  type Catalog,
} from '@ai-gift-shop/contracts';
import React from 'react';

/** The Shell's storage outlives any one Host version, so a saved cart is read defensively. */
const STORAGE_KEY = 'gift_host.cart.v1';

type Props = {
  catalog: Catalog;
  /** Called after every add, with the app whose UI the shopper tapped. Keep it stable. */
  onAdd(productId: string, origin: string): void;
  children: React.ReactNode;
};

/**
 * The cart lives in the Host and reaches the recommendations remote through CartContext. It
 * persists through the Shell's storage service and confirms changes with the Shell's haptics,
 * without the Host importing a native module.
 */
export function CartProvider({catalog, onAdd, children}: Props) {
  const {storage, haptics} = useShellServices();
  const [lines, setLines] = React.useState<CartLine[]>([]);
  const [restored, setRestored] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    storage.getItem(STORAGE_KEY).then(saved => {
      if (cancelled) return;
      // A squish added before the saved cart arrived is kept on top of it.
      setLines(current => mergeLines(readSavedLines(saved, catalog), current));
      setRestored(true);
    });
    return () => {
      cancelled = true;
    };
  }, [storage, catalog]);

  React.useEffect(() => {
    if (restored) void storage.setItem(STORAGE_KEY, JSON.stringify(lines));
  }, [restored, lines, storage]);

  const cart = React.useMemo<Cart>(() => {
    let count = 0;
    let subtotal = 0;
    for (const line of lines) {
      count += line.quantity;
      subtotal +=
        line.quantity * (catalog.productById(line.productId)?.price ?? 0);
    }
    return {
      lines,
      count,
      subtotal,
      add(productId, origin) {
        setLines(current => mergeLines(current, [{productId, quantity: 1}]));
        haptics.success();
        onAdd(productId, origin);
      },
      setQuantity(productId, quantity) {
        setLines(current =>
          quantity > 0
            ? current.map(line =>
                line.productId === productId ? {...line, quantity} : line,
              )
            : current.filter(line => line.productId !== productId),
        );
        haptics.selection();
      },
      clear() {
        setLines([]);
      },
    };
  }, [lines, catalog, haptics, onAdd]);

  return <CartContext value={cart}>{children}</CartContext>;
}

/** Adds `extra`'s quantities to `base`, keeping `base`'s order. */
function mergeLines(base: CartLine[], extra: CartLine[]): CartLine[] {
  const merged = base.map(line => ({...line}));
  for (const line of extra) {
    const existing = merged.find(item => item.productId === line.productId);
    if (existing) existing.quantity += line.quantity;
    else merged.push({...line});
  }
  return merged;
}

/** Lines from a saved cart whose products are still on sale. */
function readSavedLines(saved: string | null, catalog: Catalog): CartLine[] {
  if (saved === null) return [];
  const parsed: unknown = JSON.parse(saved);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (line): line is CartLine =>
      typeof line?.productId === 'string' &&
      typeof line?.quantity === 'number' &&
      line.quantity > 0 &&
      catalog.productById(line.productId) !== undefined,
  );
}

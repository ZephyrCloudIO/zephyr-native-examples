import type {Product} from '@ai-gift-shop/contracts';

export type Recommendation = {product: Product; reason: string};

/**
 * Picks up to `limit` squishes to show next to `anchor`: shared traits count most, a similar
 * squishiness helps, and another provider's squish beats a second one from the same lab. Without
 * an anchor, the softest squishes come first.
 */
export function recommend(
  products: readonly Product[],
  anchor: Product | undefined,
  exclude: ReadonlySet<string>,
  limit: number,
): Recommendation[] {
  const candidates = products.filter(
    product => product.id !== anchor?.id && !exclude.has(product.id),
  );
  if (anchor === undefined)
    return [...candidates]
      .sort((a, b) => b.squishiness - a.squishiness || a.price - b.price)
      .slice(0, limit)
      .map(product => ({product, reason: 'Crowd favourite'}));

  return candidates
    .map(product => {
      const shared = product.traits.filter(trait =>
        anchor.traits.includes(trait),
      );
      const score =
        shared.length * 3 +
        (Math.abs(product.squishiness - anchor.squishiness) <= 1 ? 1 : 0) -
        (product.provider.id === anchor.provider.id ? 2 : 0);
      return {
        product,
        score,
        reason: shared.length > 0 ? `Also ${shared[0]}` : 'Just as squishy',
      };
    })
    .sort((a, b) => b.score - a.score || a.product.price - b.product.price)
    .slice(0, limit)
    .map(({product, reason}) => ({product, reason}));
}

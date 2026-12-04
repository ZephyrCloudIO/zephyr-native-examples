import type {
  Catalog,
  Product,
  Provider,
  ProviderId,
} from '@ai-gift-shop/contracts';
import {squishImages} from './images';

const providers: Record<ProviderId, Provider> = {
  openai: {id: 'openai', name: 'OpenAI', color: '#10A37F'},
  anthropic: {id: 'anthropic', name: 'Anthropic', color: '#D97757'},
  google: {id: 'google', name: 'Google', color: '#4796E3'},
  meta: {id: 'meta', name: 'Meta', color: '#0668E1'},
  xai: {id: 'xai', name: 'xAI', color: '#8A90A6'},
  mistral: {id: 'mistral', name: 'Mistral AI', color: '#FA520F'},
  deepseek: {id: 'deepseek', name: 'DeepSeek', color: '#4D6BFE'},
};

const products: Product[] = [
  {
    id: 'gpt-bao-bun',
    name: 'GPT Bao Bun',
    provider: providers.openai,
    price: 1499,
    tagline: 'Steamed, soft, and always has an answer.',
    description:
      'A pillowy bao with hand-pinched pleats and a faint vanilla-bun scent. Squeeze it while you wait for a long response; it rises back about as fast as the tokens stream in.',
    squishiness: 4,
    slowRiseSeconds: 6,
    traits: ['slow-rise', 'scented', 'classic'],
    image: squishImages.openai,
  },
  {
    id: 'claude-mochi',
    name: 'Claude Mochi',
    provider: providers.anthropic,
    price: 1599,
    tagline: 'Thoughtful, helpful, and deeply squeezable.',
    description:
      'A terracotta mochi with a matte, velvety finish and a sprout that grows a little every time you think out loud. Rises slowly and considers every squeeze carefully.',
    squishiness: 5,
    slowRiseSeconds: 9,
    traits: ['slow-rise', 'matte', 'classic'],
    image: squishImages.anthropic,
  },
  {
    id: 'gemini-twin-puffs',
    name: 'Gemini Twin Puffs',
    provider: providers.google,
    price: 1899,
    tagline: 'Two squishes, one very long context window.',
    description:
      "A pair of puffs, one blue and one rosy violet, that stick together with a soft-touch magnet. Squeeze one and the other winks. Comes with a pouch big enough for your whole desk's worth of context.",
    squishiness: 3,
    slowRiseSeconds: 4,
    traits: ['duo', 'gradient', 'sparkle'],
    image: squishImages.google,
  },
  {
    id: 'llama-llama-squish',
    name: 'Llama Llama Squish',
    provider: providers.meta,
    price: 2199,
    tagline: 'Open weights, open arms.',
    description:
      'A jumbo llama with fluffy flocked wool and stubby legs that stand on any desk. Lend it to a friend, fork it, fine-tune its scarf: this llama is happy to be shared.',
    squishiness: 4,
    slowRiseSeconds: 5,
    traits: ['jumbo', 'animal', 'fluffy'],
    image: squishImages.meta,
  },
  {
    id: 'grok-black-hole',
    name: 'Grok Black Hole',
    provider: providers.xai,
    price: 1699,
    tagline: 'Squeeze it and it squeezes back.',
    description:
      'A dense, glossy black hole with a glow-in-the-dark accretion ring. Heavier than it looks, with a cheeky face that only shows up when the lights go out.',
    squishiness: 2,
    slowRiseSeconds: 3,
    traits: ['glow', 'space', 'jumbo'],
    image: squishImages.xai,
  },
  {
    id: 'le-chat-squish',
    name: 'Le Chat Squish',
    provider: providers.mistral,
    price: 1399,
    tagline: 'Très doux. Très rapide.',
    description:
      'A loaf-shaped cat dipped in a sunset gradient, from saffron to tangerine. Fast to rise, faintly scented with orange blossom, and fluent in purring.',
    squishiness: 3,
    slowRiseSeconds: 2,
    traits: ['animal', 'gradient', 'scented'],
    image: squishImages.mistral,
  },
  {
    id: 'deepseek-whale',
    name: 'DeepSeek Deep-Sea Whale',
    provider: providers.deepseek,
    price: 1299,
    tagline: 'Dives deep, rises slow.',
    description:
      'A friendly blue whale with bioluminescent freckles and a spout that wiggles. Built efficiently: the softest squish per dollar in the shop.',
    squishiness: 5,
    slowRiseSeconds: 8,
    traits: ['animal', 'slow-rise', 'glow'],
    image: squishImages.deepseek,
  },
];

const byId = new Map(products.map(product => [product.id, product]));

/** The Host owns the catalog; the recommendations remote reads it through CatalogContext. */
export const catalog: Catalog = {
  products,
  productById: id => byId.get(id),
};

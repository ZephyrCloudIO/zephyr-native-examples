'use strict';

/**
 * The Zephyr environment a build resolves its remotes from, as a selector suffix: `demo-${target}`
 * when `EXPO_PUBLIC_DEMO_VERSION` is set (the demo's builds, scripts/demo.tsx), and
 * `production-${target}` otherwise. Zephyr replaces `${target}` with `ios` or `android`, so it
 * stays a literal here.
 */
function environment() {
  return process.env.EXPO_PUBLIC_DEMO_VERSION
    ? 'demo-${target}'
    : 'production-${target}';
}

module.exports = {environment};

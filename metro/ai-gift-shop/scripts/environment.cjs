'use strict';

/**
 * The Zephyr environment a build resolves its remotes from, as a selector suffix: `demo-${target}`
 * when `EXPO_PUBLIC_DEMO_VERSION` is set (the demo's builds, scripts/demo.tsx), and
 * `production-${target}` otherwise. Zephyr replaces `${target}` with `ios` or `android`, so it
 * stays a literal here.
 *
 * Builds don't set `ZE_ENV`, so they carry no environment label, and each tag's conditions (CI,
 * branch, platform) decide which environment a build moves. Temporary:
 * ZephyrCloudIO/zephyr-packages#824 adds `environment` to `zephyr.config.*`, with `${target}`
 * replaced, so each build can be labeled with this environment and the tags can match on it.
 */
function environment() {
  return process.env.EXPO_PUBLIC_DEMO_VERSION
    ? 'demo-${target}'
    : 'production-${target}';
}

module.exports = {environment};

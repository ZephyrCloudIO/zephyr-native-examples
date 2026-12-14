'use strict';

/**
 * The Zephyr environment a build resolves its remotes from, as a selector suffix: `demo-${target}`
 * when `EXPO_PUBLIC_DEMO_VERSION` is set (the demos' builds, scripts/lib/demo.ts), and
 * `production-${target}` otherwise. Zephyr replaces `${target}` with `ios` or `android`, so it
 * stays a literal here.
 *
 * Builds don't set `ZE_ENV`, so they carry no Build Env, and each tag's conditions (CI, branch,
 * platform) decide which environment a build moves. Temporary:
 * ZephyrCloudIO/zephyr-packages#824 adds `buildEnv` to `zephyr.config.*`, with `${target}`
 * replaced, so each build can carry this name as its Build Env and the tags can match on it.
 */
function environment() {
  return process.env.EXPO_PUBLIC_DEMO_VERSION
    ? 'demo-${target}'
    : 'production-${target}';
}

module.exports = {environment};

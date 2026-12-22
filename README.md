# Zephyr examples

This repository is a pnpm workspace. Shared formatting is configured at the repository root; run `pnpm format` to format all examples or `pnpm format:check` to check them.

## Metro

The Native Shell + Host example is in [`metro/native-shell`](metro/native-shell/README.md). Its four apps—Native Shell, Host, remote blue, and remote green—are independent workspace projects under `metro/native-shell/apps/`. The Turbo package, scripts, and Ruby version pin live in `metro/native-shell`; the root `turbo.json` holds Turbo's required workspace-level task configuration. Prettier remains at the repository root.

The AI Gift Shop is in [`metro/ai-gift-shop`](metro/ai-gift-shop/README.md): the same Native Shell + Host split on Expo (SDK 58), with a recommendations remote nested under the Host and a contracts package for what crosses each boundary. Its three apps live under `metro/ai-gift-shop/apps/` and its shared packages under `metro/ai-gift-shop/packages/`.

## Dependency security checks

Run `pnpm test:metro-assets` after changing Metro's asset dependencies. The workspace
pins Metro 0.82.5's `image-size` dependency to 2.0.3 and patches its consumer to use
the named export and buffer input required by image-size 2. The tests cover image
dimensions from buffers, file-backed bundle metadata, and empty-image rejection.
Keep the Metro patch until this example moves to a compatible upstream release.

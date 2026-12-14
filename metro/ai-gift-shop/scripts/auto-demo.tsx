/**
 * The auto demo: `pnpm auto-demo:ios` / `pnpm auto-demo:android` from metro/ai-gift-shop.
 *
 * A shorter update demo that runs on its own: it boots a simulator or emulator without asking,
 * ships three versions of the Host to its `demo-<platform>` environment, and Maestro drives the
 * app through each one. Nothing happens in the dashboard.
 *
 * 1. v1, and a Shell built for the demo: the shop boots and Maestro scrolls through the catalog.
 * 2. v2, a bad release: its catalog throws while rendering. The Shell offers a restart; after it
 *    the Shop tab shows an error card where the catalog was, and the rest of the Host works.
 * 3. v3, the fix: after the restart the catalog is back, in a dark yellow theme that sets v3
 *    apart from v1.
 *
 * It stops twice, on v1 and on v2, until you press SPACE or ENTER, so each can be shown before
 * the next version ships.
 *
 * The recommendations remote isn't part of it: the Host builds against whatever version
 * `gift-recommendations@demo-<platform>` serves, and the flows stay off the screens that load it.
 * See README.md → Auto demo.
 */
import {
  ENVIRONMENT,
  PLATFORM,
  buildShell,
  edgeServesLastPublish,
  installShell,
  maestro,
  preflight,
  publish,
  versionLabel,
} from './lib/demo.js';
import {type TaskDef, pause, runTaskPipeline} from './lib/pipeline.js';

const tasks: TaskDef[] = [
  {
    title: 'Preflight',
    run: log => preflight(log, {confirmBoot: false}),
  },
  {
    title: 'Publish gift-host v1',
    run: log => publish('host', 'v1', log),
  },
  {
    title: 'Build the Shell',
    run: buildShell,
  },
  {
    title: 'Install the Shell',
    run: installShell,
  },
  {
    title: 'v1: the shop boots',
    run: async log => {
      await edgeServesLastPublish(log);
      await maestro('auto-demo/v1-boot.yaml', log);
    },
  },
  {
    title: 'Showing v1',
    run: log =>
      pause(
        [
          `The shop runs **gift-host** ${versionLabel('host', 'v1')} from **${ENVIRONMENT}**.`,
          'Next: **v2**, a release whose catalog fails to load.',
        ].join('\n'),
        log,
        {label: '⏸ ON V1', prompt: 'Press SPACE (or ENTER) to ship v2'},
      ),
  },
  {
    title: 'Publish gift-host v2, which breaks the catalog',
    // The Shop tab's catalog throws in a build with this set (apps/host/src/screens/ShopScreen.tsx).
    run: log => publish('host', 'v2', log, {EXPO_PUBLIC_DEMO_BREAK: 'catalog'}),
  },
  {
    title: 'v2: the catalog fails, the shop stays up',
    run: log => maestro('auto-demo/v2-broken.yaml', log),
  },
  {
    title: 'Showing v2',
    run: log =>
      pause(
        [
          `**gift-host** ${versionLabel('host', 'v2')} broke the catalog; the rest of the shop still works.`,
          'Next: **v3**, which fixes it and turns the shop dark yellow.',
        ].join('\n'),
        log,
        {label: '⏸ ON V2', prompt: 'Press SPACE (or ENTER) to ship v3'},
      ),
  },
  {
    title: 'Publish gift-host v3, the fix',
    // The theme is in @ai-gift-shop/ui (`useTheme`), which the Host bundles its own copy of.
    run: log => publish('host', 'v3', log, {EXPO_PUBLIC_DEMO_THEME: 'yellow'}),
  },
  {
    title: 'v3: the catalog is back',
    run: log => maestro('auto-demo/v3-fixed.yaml', log),
  },
];

await runTaskPipeline(tasks, {
  title: '🎁 AI Gift Shop auto demo',
  subtitle: PLATFORM,
});

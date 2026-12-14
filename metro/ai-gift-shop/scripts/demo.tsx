/**
 * The over-the-air update demo: `pnpm demo:ios` / `pnpm demo:android` from metro/ai-gift-shop.
 *
 * It publishes versions of the Host and the recommendations remote to their `demo-<platform>`
 * environments, and Maestro checks each one reaching a running Shell:
 *
 * 1. v1 of both, and a Shell built for the demo: the shop boots on v1.
 * 2. v2 of both. The Shell offers a restart; after it the Host runs v2, and the v2 remote throws
 *    while rendering, so the Host shows its error card where the carousel was.
 * 3. You roll the remote back to v1 in the Zephyr dashboard; after the restart it renders again.
 * 4. v3 of both fixes it.
 *
 * scripts/lib/demo.ts holds what it shares with the auto demo (scripts/auto-demo.tsx), which
 * needs no dashboard step. See README.md → Update demo.
 */
import {
  ENVIRONMENT,
  PLATFORM,
  type Log,
  type Version,
  buildShell,
  edgeServesLastPublish,
  installShell,
  maestro,
  preflight,
  publish,
  versionLabel,
} from './lib/demo.js';
import {type TaskDef, pause, runTaskPipeline} from './lib/pipeline.js';

async function publishBoth(version: Version, log: Log): Promise<void> {
  await publish('recommendations', version, log);
  await publish('host', version, log);
}

const tasks: TaskDef[] = [
  {
    title: 'Preflight',
    run: log => preflight(log, {confirmBoot: true}),
  },
  {
    title: 'Publish v1',
    run: log => publishBoth('v1', log),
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
    title: 'Phase 1: boot on v1',
    run: async log => {
      await edgeServesLastPublish(log);
      await maestro('phase1-boot.yaml', log);
    },
  },
  {
    title: 'Publish v2',
    run: log => publishBoth('v2', log),
  },
  {
    title: 'Phase 2: update to v2, which breaks the remote',
    run: log => maestro('phase2-broken.yaml', log),
  },
  {
    title: 'Manual: roll back gift-recommendations',
    run: log =>
      pause(
        [
          `In the Zephyr dashboard, roll back **gift-recommendations**' **${ENVIRONMENT}** environment`,
          `from ${versionLabel('recommendations', 'v2')} to ${versionLabel('recommendations', 'v1')}.`,
          `Leave **gift-host** on ${versionLabel('host', 'v2')}. See README.md → Update demo.`,
        ].join('\n'),
        log,
        {label: '⏪ ROLLBACK', prompt: 'Press SPACE once the rollback is live'},
      ),
  },
  {
    title: 'Phase 3: the rollback reaches the app',
    run: log => maestro('phase3-rollback.yaml', log),
  },
  {
    title: 'Publish v3',
    run: log => publishBoth('v3', log),
  },
  {
    title: 'Phase 4: v3 fixes the remote',
    run: async log => {
      try {
        await maestro('phase4-fixed.yaml', log);
      } catch {
        // A rollback can leave the environment pinned to the version it rolled back to.
        await pause(
          [
            `v3 didn't reach the app. Check that **gift-recommendations**' **${ENVIRONMENT}**`,
            `environment follows the **${ENVIRONMENT}** tag and serves ${versionLabel('recommendations', 'v3')};`,
            'point it back at the tag if the rollback pinned it, then continue to retry.',
          ].join('\n'),
          log,
          {label: '⚠ NO UPDATE', prompt: 'Press SPACE to retry'},
        );
        await maestro('phase4-fixed.yaml', log);
      }
    },
  },
  {
    // Keeps the pipeline, and the app on screen, open until you're done showing it.
    title: 'Done',
    run: log =>
      pause(
        [
          'Every phase passed: v1 booted, v2 broke the remote, the rollback restored it, v3 fixed it.',
          'The app stays installed; tap around, or end the demo.',
        ].join('\n'),
        log,
        {label: '🎉 DONE', prompt: 'Press SPACE to exit'},
      ),
  },
];

await runTaskPipeline(tasks, {
  title: '🎁 AI Gift Shop update demo',
  subtitle: PLATFORM,
});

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
 * Every build here sets `EXPO_PUBLIC_DEMO_VERSION`, which points the selectors at the demo
 * environments (scripts/environment.cjs), makes the Shell check for updates every 10 seconds and
 * picks what each version renders. The demo tags match only the platform, so each publish moves
 * its environment, whoever runs it. See README.md → Update demo.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execa} from 'execa';
import {ensureDevice} from './lib/devices.js';
import {
  type LogMessage,
  type TaskDef,
  exec,
  execArgs,
  pause,
  runTaskPipeline,
  sleep,
  sourcesHash,
} from './lib/pipeline.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SHELL = join(ROOT, 'apps/shell');
const FLOWS = join(SHELL, 'e2e/flows');
const APP_ID = 'io.zephyr.examples.aigiftshop';

const PLATFORM = process.argv[2];
if (PLATFORM !== 'ios' && PLATFORM !== 'android') {
  console.error('Usage: pnpm demo:ios | pnpm demo:android');
  process.exit(1);
}
const ENVIRONMENT = `demo-${PLATFORM}`;

type Log = (message: LogMessage) => void;
type Remote = 'recommendations' | 'host';
type Version = 'v1' | 'v2' | 'v3';

const ZEPHYR_APP: Record<Remote, string> = {
  recommendations: 'gift-recommendations',
  host: 'gift-host',
};

// ── Publishing ─────────────────────────────────────────────────────────────

/** The Zephyr build number of each publish, keyed `<remote>@<version>`, for the pause messages. */
const published = new Map<string, string>();

// After a publish moves an environment, Zephyr's edge served the new manifest within 2 seconds in
// our measurements. A fresh install launched before that would load the previous version, so
// Phase 1 starts at least this long after the last publish.
const EDGE_PROPAGATION_MS = 10_000;
let lastPublishAt = 0;

/**
 * Publishes `remote` as `version`. The remote goes first in every pair: the Host's build resolves
 * `gift-recommendations@demo-<platform>`, so it needs the remote there already.
 */
async function publish(
  remote: Remote,
  version: Version,
  log: Log,
): Promise<void> {
  log(`Publishing ${ZEPHYR_APP[remote]} ${version} to ${ENVIRONMENT}…`);
  let build: string | undefined;
  await exec(
    `pnpm --filter @ai-gift-shop/${remote} run publish:${PLATFORM}`,
    line => {
      log(line);
      // `gift-host.zephyr-native-examples.zephyrcloudio#10375`, printed before and after the
      // build: the last one is the deployed version, `rodrigo-10375-gift-host-…` in its URL and
      // `….10375` in its dashboard name. Zephyr colors its output, so the ANSI escapes go first.
      const plain = String(line).replace(/\x1b\[[0-9;]*m/g, '');
      const match = new RegExp(
        `\\b${ZEPHYR_APP[remote]}\\.[\\w-]+\\.[\\w-]+#(\\d+)`,
      ).exec(plain);
      if (match) build = `#${match[1]}`;
    },
    {cwd: ROOT, env: {EXPO_PUBLIC_DEMO_VERSION: version}},
  );
  if (build) {
    published.set(`${remote}@${version}`, build);
    log(`→ ${ZEPHYR_APP[remote]} ${version} is build ${build}`);
  }
  lastPublishAt = Date.now();
}

async function publishBoth(version: Version, log: Log): Promise<void> {
  await publish('recommendations', version, log);
  await publish('host', version, log);
}

function versionLabel(remote: Remote, version: Version): string {
  const name = published.get(`${remote}@${version}`);
  return name ? `**${version}** (**${name}**)` : `**${version}**`;
}

// ── The Shell ──────────────────────────────────────────────────────────────

// Everything that ends up in the Shell's binary or its bundle: rebuild when any of it changes.
const SHELL_SOURCES = [
  'apps/shell',
  'packages',
  'scripts/environment.cjs',
  'scripts/federation.cjs',
  'scripts/metro.cjs',
  '../../patches',
  '../../pnpm-lock.yaml',
];
const BUILD_DIR = join(SHELL, 'build');
const STATE_FILE = join(BUILD_DIR, `demo-${PLATFORM}.state`);
// The Shell is built once, as part of v1: the version only matters to the remotes.
const SHELL_BUILD_ENV = {EXPO_PUBLIC_DEMO_VERSION: 'v1'};

function shellArtifact(): string | undefined {
  if (PLATFORM === 'android') {
    const apk = join(
      SHELL,
      'android/app/build/outputs/apk/release/app-release.apk',
    );
    return existsSync(apk) ? apk : undefined;
  }
  const products = join(
    BUILD_DIR,
    'demo-ios/Build/Products/Release-iphonesimulator',
  );
  const app = existsSync(products)
    ? readdirSync(products).find(f => f.endsWith('.app'))
    : undefined;
  return app ? join(products, app) : undefined;
}

async function buildShell(log: Log): Promise<void> {
  await exec(`pnpm exec expo prebuild -p ${PLATFORM}`, log, {
    cwd: SHELL,
    env: SHELL_BUILD_ENV,
  });
  if (PLATFORM === 'android') {
    // Gradle doesn't track the environment or zephyr.config.cjs, and would reuse a bundle built
    // for production.
    rmSync(join(SHELL, 'android/app/build/generated/assets'), {
      recursive: true,
      force: true,
    });
    await execArgs('./gradlew', ['assembleRelease', '--no-daemon'], log, {
      cwd: join(SHELL, 'android'),
      env: SHELL_BUILD_ENV,
    });
    return;
  }
  const workspace = readdirSync(join(SHELL, 'ios')).find(f =>
    f.endsWith('.xcworkspace'),
  );
  if (!workspace)
    throw new Error('expo prebuild left no .xcworkspace in apps/shell/ios');
  await execArgs(
    'xcodebuild',
    [
      '-quiet',
      '-workspace',
      join('ios', workspace),
      '-scheme',
      workspace.replace(/\.xcworkspace$/, ''),
      '-configuration',
      'Release',
      '-sdk',
      'iphonesimulator',
      '-destination',
      'generic/platform=iOS Simulator',
      '-derivedDataPath',
      join(BUILD_DIR, 'demo-ios'),
      'CODE_SIGNING_ALLOWED=NO',
    ],
    log,
    {cwd: SHELL, env: SHELL_BUILD_ENV},
  );
}

async function installShell(log: Log): Promise<void> {
  const artifact = shellArtifact();
  if (!artifact) throw new Error('No Shell build to install');
  // Uninstalling drops the bundle cache, so the app starts from what the environments serve now.
  if (PLATFORM === 'android') {
    await execa('adb', ['uninstall', APP_ID], {reject: false});
    await execArgs('adb', ['install', artifact], log);
  } else {
    await execa('xcrun', ['simctl', 'uninstall', 'booted', APP_ID], {
      reject: false,
    });
    await execArgs('xcrun', ['simctl', 'install', 'booted', artifact], log);
  }
  log(`Installed ${artifact}`);
}

// ── Maestro ────────────────────────────────────────────────────────────────

function maestro(flow: string, log: Log): Promise<void> {
  return execArgs(
    'maestro',
    [
      '--platform',
      PLATFORM,
      'test',
      '-e',
      `APP_ID=${APP_ID}`,
      join(FLOWS, flow),
    ],
    log,
    {cwd: ROOT},
  );
}

// ── Tasks ──────────────────────────────────────────────────────────────────

const tasks: TaskDef[] = [
  {
    title: 'Preflight',
    run: async log => {
      if (!process.env.ZE_SECRET_TOKEN)
        throw new Error(
          'Set ZE_SECRET_TOKEN: the builds run without a terminal, so Zephyr cannot open its login.',
        );
      const {exitCode} = await execa('maestro', ['--version'], {reject: false});
      if (exitCode !== 0)
        throw new Error('Maestro is not installed: https://maestro.dev');
      await ensureDevice(PLATFORM, log);
    },
  },
  {
    title: 'Publish v1',
    run: log => publishBoth('v1', log),
  },
  {
    title: 'Build the Shell',
    run: async log => {
      const hash = await sourcesHash(ROOT, SHELL_SOURCES, `demo:${PLATFORM}`);
      const built =
        existsSync(STATE_FILE) &&
        readFileSync(STATE_FILE, 'utf8').trim() === hash;
      if (built && shellArtifact()) {
        log('The Shell is unchanged since its last demo build; reusing it.');
        return;
      }
      await buildShell(log);
      mkdirSync(BUILD_DIR, {recursive: true});
      writeFileSync(STATE_FILE, `${hash}\n`);
    },
  },
  {
    title: 'Install the Shell',
    run: installShell,
  },
  {
    title: 'Phase 1: boot on v1',
    run: async log => {
      const remaining = EDGE_PROPAGATION_MS - (Date.now() - lastPublishAt);
      if (remaining > 0) {
        log(
          `Waiting ${Math.ceil(remaining / 1000)}s for Zephyr's edge to serve v1…`,
        );
        await sleep(remaining);
      }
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

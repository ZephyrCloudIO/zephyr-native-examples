/**
 * What the demo scripts (scripts/demo.tsx, scripts/auto-demo.tsx) share: publishing a demo
 * version of the Host or the remote, building and installing the demo's Shell, and running a
 * Maestro flow against it.
 *
 * Every build here sets `EXPO_PUBLIC_DEMO_VERSION`, which points the selectors at the demo
 * environments (scripts/environment.cjs), makes the Shell check for updates every 10 seconds and
 * shows each app's version badge. The demo tags match only the platform, so each publish moves
 * its environment, whoever runs it.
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
import {ensureDevice} from './devices.js';
import {
  type LogMessage,
  exec,
  execArgs,
  sleep,
  sourcesHash,
} from './pipeline.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SHELL = join(ROOT, 'apps/shell');
const FLOWS = join(SHELL, 'e2e/flows');
const APP_ID = 'io.zephyr.examples.aigiftshop';

const platform = process.argv[2];
if (platform !== 'ios' && platform !== 'android') {
  console.error(
    'Usage: pnpm demo:ios | demo:android | auto-demo:ios | auto-demo:android',
  );
  process.exit(1);
}
export const PLATFORM: 'ios' | 'android' = platform;
export const ENVIRONMENT = `demo-${PLATFORM}`;

export type Log = (message: LogMessage) => void;
export type Remote = 'recommendations' | 'host';
export type Version = 'v1' | 'v2' | 'v3';

export const ZEPHYR_APP: Record<Remote, string> = {
  recommendations: 'gift-recommendations',
  host: 'gift-host',
};

// ── Preflight ──────────────────────────────────────────────────────────────

/**
 * Checks what the demos need before anything is published, and makes sure a simulator or
 * emulator is running. `confirmBoot` asks before booting one.
 */
export async function preflight(
  log: Log,
  {confirmBoot}: {confirmBoot: boolean},
): Promise<void> {
  if (!process.env.ZE_SECRET_TOKEN)
    throw new Error(
      'Set ZE_SECRET_TOKEN: the builds run without a terminal, so Zephyr cannot open its login.',
    );
  const {exitCode} = await execa('maestro', ['--version'], {reject: false});
  if (exitCode !== 0)
    throw new Error('Maestro is not installed: https://maestro.dev');
  await ensureDevice(PLATFORM, log, confirmBoot);
}

// ── Publishing ─────────────────────────────────────────────────────────────

/** The Zephyr build number of each publish, keyed `<remote>@<version>`, for the pause messages. */
const published = new Map<string, string>();

// After a publish moves an environment, Zephyr's edge served the new manifest within 2 seconds in
// our measurements. A fresh install launched before that would load the previous version, so the
// first launch starts at least this long after the last publish (`edgeServesLastPublish`).
const EDGE_PROPAGATION_MS = 5_000;
let lastPublishAt = 0;

/**
 * Publishes `remote` as `version`, with `env` added to the build's environment. When a demo
 * publishes both, the remote goes first: the Host's build resolves
 * `gift-recommendations@demo-<platform>`, so it needs the remote there already.
 */
export async function publish(
  remote: Remote,
  version: Version,
  log: Log,
  env: Record<string, string> = {},
): Promise<void> {
  log(`Publishing ${ZEPHYR_APP[remote]} ${version} to ${ENVIRONMENT}…`);
  let build: string | undefined;
  await exec(
    `pnpm --filter @ai-gift-shop/${remote} run publish:${PLATFORM}`,
    line => {
      log(line);
      // `gift-host.zephyr-native-examples.zephyrcloudio#10375`, printed before and after the
      // build: the last one is the deployed version, `<user>-10375-gift-host-…` in its URL and
      // `….10375` in its dashboard name. Zephyr colors its output, so the ANSI escapes go first.
      const plain = String(line).replace(/\x1b\[[0-9;]*m/g, '');
      const match = new RegExp(
        `\\b${ZEPHYR_APP[remote]}\\.[\\w-]+\\.[\\w-]+#(\\d+)`,
      ).exec(plain);
      if (match) build = `#${match[1]}`;
    },
    {cwd: ROOT, env: {EXPO_PUBLIC_DEMO_VERSION: version, ...env}},
  );
  if (build) {
    published.set(`${remote}@${version}`, build);
    log(`→ ${ZEPHYR_APP[remote]} ${version} is build ${build}`);
  }
  lastPublishAt = Date.now();
}

/** `**v2** (**#10375**)` for a pause message, or the version alone if its publish printed no build. */
export function versionLabel(remote: Remote, version: Version): string {
  const name = published.get(`${remote}@${version}`);
  return name ? `**${version}** (**${name}**)` : `**${version}**`;
}

/** Waits until Zephyr's edge serves the last publish. */
export async function edgeServesLastPublish(log: Log): Promise<void> {
  const remaining = EDGE_PROPAGATION_MS - (Date.now() - lastPublishAt);
  if (remaining <= 0) return;
  log(
    `Waiting ${Math.ceil(remaining / 1000)}s for Zephyr's edge to serve the last publish…`,
  );
  await sleep(remaining);
}

// ── The Shell ──────────────────────────────────────────────────────────────

// Everything that ends up in the Shell's binary or its bundle: rebuild when any of it changes.
// The Maestro flows live in apps/shell and don't.
const SHELL_SOURCES = [
  'apps/shell',
  ':(exclude)apps/shell/e2e',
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

async function runShellBuild(log: Log): Promise<void> {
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

/**
 * Builds a Release Shell for the simulator or emulator, unless its sources are unchanged since
 * the last demo build. The Host's demo environment must serve a version first: the build
 * resolves `gift-host@demo-<platform>`.
 */
export async function buildShell(log: Log): Promise<void> {
  const hash = await sourcesHash(ROOT, SHELL_SOURCES, `demo:${PLATFORM}`);
  const built =
    existsSync(STATE_FILE) && readFileSync(STATE_FILE, 'utf8').trim() === hash;
  if (built && shellArtifact()) {
    log('The Shell is unchanged since its last demo build; reusing it.');
    return;
  }
  await runShellBuild(log);
  mkdirSync(BUILD_DIR, {recursive: true});
  writeFileSync(STATE_FILE, `${hash}\n`);
}

export async function installShell(log: Log): Promise<void> {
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

// Recent JDKs print a block of `WARNING:` lines on every Maestro run, for three things its
// dependencies do: jansi loads a native library, picocli sets final fields reflectively and
// GraalVM's Truffle uses sun.misc.Unsafe. Each option permits one of them, as the warnings
// themselves suggest, which changes nothing else: the JDK allows all three already.
const MAESTRO_JVM_OPTIONS = [
  '--enable-native-access=ALL-UNNAMED',
  '--enable-final-field-mutation=ALL-UNNAMED',
  '--sun-misc-unsafe-memory-access=allow',
];

let maestroOpts: Promise<string> | undefined;

/**
 * `MAESTRO_OPTS` for the JDK Maestro runs on: yours, plus the options above that this JDK
 * accepts. A JDK that doesn't know an option refuses to start with it, so each is tried first.
 */
function maestroJvmOptions(): Promise<string> {
  maestroOpts ??= (async () => {
    // The `java` Maestro's launcher picks.
    const java = process.env.JAVA_HOME
      ? join(process.env.JAVA_HOME, 'bin/java')
      : 'java';
    const accepted = await Promise.all(
      MAESTRO_JVM_OPTIONS.map(async option => {
        const {exitCode} = await execa(java, [option, '-version'], {
          reject: false,
        });
        return exitCode === 0 ? option : undefined;
      }),
    );
    return [process.env.MAESTRO_OPTS, ...accepted].filter(Boolean).join(' ');
  })();
  return maestroOpts;
}

/** Runs a flow from apps/shell/e2e/flows, e.g. `phase1-boot.yaml`. */
export async function maestro(flow: string, log: Log): Promise<void> {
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
    {cwd: ROOT, env: {MAESTRO_OPTS: await maestroJvmOptions()}},
  );
}

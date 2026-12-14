import {execa} from 'execa';
import {type LogMessage, pause, sleep} from './pipeline.js';

type Log = (message: LogMessage) => void;

/**
 * Makes sure a simulator or emulator is running before anything is installed on it. If none is,
 * it boots one, and with `confirmBoot` asks first: you might be about to plug in a device. The
 * device is left running. `ZE_IOS_SIMULATOR` / `ZE_ANDROID_AVD` pick which one to boot.
 */
export async function ensureDevice(
  platform: 'ios' | 'android',
  log: Log,
  confirmBoot: boolean,
): Promise<void> {
  if (platform === 'android') await ensureAndroidDevice(log, confirmBoot);
  else await ensureIosSimulator(log, confirmBoot);
}

async function listAndroidDevices(): Promise<string[]> {
  const {stdout} = await execa('adb', ['devices'], {reject: false});
  return stdout
    .split('\n')
    .slice(1)
    .map(line => line.trim())
    .filter(line => /\tdevice$/.test(line))
    .map(line => line.split('\t')[0]!);
}

async function ensureAndroidDevice(
  log: Log,
  confirmBoot: boolean,
): Promise<void> {
  const devices = await listAndroidDevices();
  if (devices.length > 0) {
    log(`Android device(s) ready: ${devices.join(', ')}`);
    return;
  }

  const {stdout: avdList, exitCode} = await execa('emulator', ['-list-avds'], {
    reject: false,
  });
  if (exitCode !== 0)
    throw new Error(
      'No Android device connected and `emulator` is not on PATH. ' +
        'Add `$ANDROID_HOME/emulator` to PATH or boot a device yourself.',
    );
  const avds = avdList.trim().split('\n').filter(Boolean);
  if (avds.length === 0)
    throw new Error(
      'No Android device connected and no AVDs. Create one in Android Studio.',
    );
  const avd = process.env.ZE_ANDROID_AVD ?? avds[0]!;
  if (!avds.includes(avd))
    throw new Error(
      `ZE_ANDROID_AVD="${avd}" not found. Available: ${avds.join(', ')}`,
    );

  if (confirmBoot)
    await pause(
      `No Android device connected. Continue to boot AVD **${avd}**, or Ctrl+C to abort.`,
      log,
      {
        label: '▶ BOOT DEVICE',
        prompt: 'Press SPACE to boot · Ctrl+C to abort',
      },
    );
  log(`Booting AVD "${avd}"…`);
  execa('emulator', ['-avd', avd, '-no-boot-anim'], {
    detached: true,
    stdio: 'ignore',
    reject: false,
  }).unref?.();

  const deadline = Date.now() + 180_000;
  while (Date.now() < deadline) {
    await sleep(2000);
    const {stdout} = await execa(
      'adb',
      ['shell', 'getprop', 'sys.boot_completed'],
      {
        reject: false,
      },
    );
    if (stdout.trim() === '1') {
      log(`AVD "${avd}" booted`);
      return;
    }
  }
  throw new Error(`AVD "${avd}" did not finish booting within 3 minutes.`);
}

async function ensureIosSimulator(
  log: Log,
  confirmBoot: boolean,
): Promise<void> {
  const {stdout: bootedList} = await execa(
    'xcrun',
    ['simctl', 'list', 'devices', 'booted'],
    {
      reject: false,
    },
  );
  const booted = bootedList
    .split('\n')
    .filter(line => line.includes('(Booted)'));
  if (booted.length === 1) {
    log(`iOS simulator booted: ${booted[0]!.trim()}`);
    return;
  }
  if (booted.length > 1)
    throw new Error(
      `${booted.length} iOS simulators are booted; \`simctl install booted\` and Maestro need exactly one. Shut the others down.`,
    );

  const {stdout: json} = await execa('xcrun', [
    'simctl',
    'list',
    'devices',
    'available',
    '-j',
  ]);
  const data = JSON.parse(json) as {
    devices: Record<
      string,
      Array<{udid: string; name: string; isAvailable?: boolean}>
    >;
  };
  // Runtimes look like `com.apple.CoreSimulator.SimRuntime.iOS-26-1`; take the newest.
  const runtime = Object.keys(data.devices)
    .filter(key => key.includes('iOS'))
    .sort()
    .pop();
  if (!runtime)
    throw new Error(
      'No iOS simulator runtimes. Install one in Xcode → Settings → Components.',
    );
  const candidates = (data.devices[runtime] ?? []).filter(
    device => device.isAvailable !== false,
  );
  const name = process.env.ZE_IOS_SIMULATOR;
  const device =
    (name
      ? candidates.find(candidate => candidate.name === name)
      : undefined) ??
    candidates.find(candidate => candidate.name.startsWith('iPhone'));
  if (!device)
    throw new Error(
      name
        ? `ZE_IOS_SIMULATOR="${name}" not found. Available: ${candidates.map(c => c.name).join(', ')}`
        : `No iPhone simulator in runtime "${runtime}".`,
    );

  if (confirmBoot)
    await pause(
      `No iOS simulator booted. Continue to boot **${device.name}**, or Ctrl+C to abort.`,
      log,
      {
        label: '▶ BOOT DEVICE',
        prompt: 'Press SPACE to boot · Ctrl+C to abort',
      },
    );
  log(`Booting simulator "${device.name}"…`);
  await execa('xcrun', ['simctl', 'boot', device.udid], {reject: false});
  execa('open', ['-a', 'Simulator'], {reject: false}).catch(() => {});
  // `bootstatus` waits until the simulator is ready; `boot` returns as soon as it starts.
  await execa('xcrun', ['simctl', 'bootstatus', device.udid]);
  log(`iOS simulator "${device.name}" ready`);
}

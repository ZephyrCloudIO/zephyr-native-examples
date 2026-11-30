'use strict';
/**
 * The Module Federation share policy for every app, derived from the apps' package.json files.
 *
 * The Shell is the only app in a store binary, so it is the only one that can link native code.
 * It provides, eagerly, `react`, `@ai-gift-shop/contracts` and each package with native code that
 * the Host or a remote depends on. The Host and remotes take those from it (`import: false`) and
 * never bundle their own copy.
 *
 * A Host or remote that depends on a native package the Shell doesn't provide, or on a different
 * version of one, fails when Metro loads its config: its JavaScript would call native code that
 * is missing from (or different in) the installed binary. This is a build-time check; a bundle
 * built against one Shell can still reach an older installed Shell, so ship bundles only to
 * Shells with the same native dependencies.
 *
 * Module Federation shares by exact import specifier. A package that imports a provided
 * package's internals by deep path (React Native's own libraries import
 * `react-native/Libraries/...`) needs that path in DEEP_IMPORTS, or the importing bundle gets a
 * second copy of the internal, and with it a second view-config registry or renderer.
 */
const fs = require('node:fs');
const path = require('node:path');

const APPS_DIR = path.resolve(__dirname, '../apps');
const SHELL_DIR = path.join(APPS_DIR, 'shell');

/**
 * Shared even though they have no native code. Two Reacts in one runtime break every hook, and
 * the contracts' React contexts only connect a provider and a consumer made from the same module.
 */
const ALWAYS_SHARED = ['react', '@ai-gift-shop/contracts'];

/**
 * Native packages that the Host and remotes reach through a provided package rather than
 * declare themselves, mapped to the package they come with: expo-image imports
 * expo-modules-core, which is a dependency of expo.
 */
const TRANSITIVE = {'expo-modules-core': 'expo'};

/** Deep imports, shared at their package's version. */
const DEEP_IMPORTS = [];

/** Every Host and remote: the other apps under apps/. */
function consumerDirs() {
  return fs
    .readdirSync(APPS_DIR, {withFileTypes: true})
    .filter(entry => entry.isDirectory() && entry.name !== 'shell')
    .map(entry => path.join(APPS_DIR, entry.name))
    .filter(dir => fs.existsSync(path.join(dir, 'package.json')));
}

function readPackageJson(dir) {
  return JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
}

function installedPackageDir(name, fromDir) {
  return path.dirname(
    require.resolve(`${name}/package.json`, {paths: [fromDir]}),
  );
}

/** `react-native/Libraries/X` → `react-native`; `@scope/name/x` → `@scope/name`. */
function packageOf(specifier) {
  const parts = specifier.split('/');
  return parts.slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
}

const nativeCodeCache = new Map();

/** Autolinking links a package with an Android project, an iOS podspec or an Expo module config. */
function hasNativeCode(packageDir) {
  let native = nativeCodeCache.get(packageDir);
  if (native === undefined) {
    native =
      fs.existsSync(path.join(packageDir, 'android')) ||
      fs.existsSync(path.join(packageDir, 'expo-module.config.json')) ||
      fs.readdirSync(packageDir).some(file => file.endsWith('.podspec'));
    nativeCodeCache.set(packageDir, native);
  }
  return native;
}

function versionIn(name, fromDir) {
  return readPackageJson(installedPackageDir(name, fromDir)).version;
}

/** Package name → version, for everything the Shell provides. */
function shellProvided() {
  const provided = new Map();
  for (const name of Object.keys(readPackageJson(SHELL_DIR).dependencies)) {
    if (
      ALWAYS_SHARED.includes(name) ||
      hasNativeCode(installedPackageDir(name, SHELL_DIR))
    )
      provided.set(name, versionIn(name, SHELL_DIR));
  }
  for (const [name, owner] of Object.entries(TRANSITIVE)) {
    if (!provided.has(owner))
      throw new Error(
        `TRANSITIVE lists ${name} with ${owner}, but the Shell does not provide ${owner}.`,
      );
    provided.set(name, versionIn(name, installedPackageDir(owner, SHELL_DIR)));
  }
  for (const deep of DEEP_IMPORTS) {
    const version = provided.get(packageOf(deep));
    if (version === undefined)
      throw new Error(
        `DEEP_IMPORTS lists ${deep}, but the Shell does not provide ${packageOf(deep)}.`,
      );
    provided.set(deep, version);
  }
  return provided;
}

/** The declared package a shared name depends on: itself, its transitive owner, or its package. */
function declaredAs(name) {
  return TRANSITIVE[name] ?? packageOf(name);
}

/**
 * `shared` for the Shell: what it provides that some Host or remote uses, eagerly. Packages only
 * the Shell uses (expo-haptics, expo-sqlite) stay out: the Host and remotes reach them through
 * the contracts' ShellServices, never by import.
 */
function shellShared() {
  const used = new Set(
    consumerDirs().flatMap(dir =>
      Object.keys(readPackageJson(dir).dependencies ?? {}),
    ),
  );
  return Object.fromEntries(
    [...shellProvided()]
      .filter(([name]) => used.has(declaredAs(name)))
      .map(([name, version]) => [
        name,
        {singleton: true, eager: true, requiredVersion: version, version},
      ]),
  );
}

/**
 * `shared` for the Host or a remote in `appDir`: the provided packages it depends on, taken from
 * the Shell. Throws for a native dependency the Shell doesn't provide at the same version.
 */
function consumerShared(appDir) {
  const provided = shellProvided();
  const app = readPackageJson(appDir);
  const shared = {};
  const problems = [];
  for (const name of Object.keys(app.dependencies ?? {})) {
    const version = versionIn(name, appDir);
    const shellVersion = provided.get(name);
    if (shellVersion === undefined) {
      if (hasNativeCode(installedPackageDir(name, appDir)))
        problems.push(
          `${name}@${version} has native code, but the Shell doesn't depend on it`,
        );
      continue;
    }
    if (version !== shellVersion) {
      problems.push(
        `${name}@${version}, but the Shell provides ${shellVersion}`,
      );
      continue;
    }
    shared[name] = {
      singleton: true,
      eager: false,
      import: false,
      requiredVersion: version,
      version,
    };
  }
  for (const [name, version] of provided) {
    if (shared[name] === undefined && shared[declaredAs(name)] !== undefined)
      shared[name] = {
        ...shared[declaredAs(name)],
        requiredVersion: version,
        version,
      };
  }
  if (problems.length > 0)
    throw new Error(
      `${app.name} can't run in the Shell:\n- ${problems.join('\n- ')}\n` +
        'Add the package to apps/shell/package.json at the same version, then rebuild the Shell.',
    );
  return shared;
}

/**
 * A Metro resolver for the Host or a remote that fails the build when one of its dependencies
 * imports a native package that isn't shared, e.g. a library that pulls in expo-asset. Bundled
 * into the Host, that package's JavaScript would talk to whatever native module the Shell
 * happens to link, at whatever version, or to none.
 *
 * It only sees what Module Federation doesn't resolve itself: shared modules and remotes never
 * reach it.
 */
function nativeBoundaryResolver(appDir, shared, next) {
  const appName = readPackageJson(appDir).name;
  return (context, moduleName, platform) => {
    const resolution = (next ?? context.resolveRequest)(
      context,
      moduleName,
      platform,
    );
    if (
      resolution.type !== 'sourceFile' ||
      moduleName.startsWith('.') ||
      path.isAbsolute(moduleName)
    )
      return resolution;
    const name = packageOf(moduleName);
    if (shared[name] !== undefined || shared[moduleName] !== undefined)
      return resolution;
    const marker = `${path.sep}node_modules${path.sep}${name}${path.sep}`;
    const index = resolution.filePath.lastIndexOf(marker);
    if (index === -1) return resolution;
    const packageDir = resolution.filePath.slice(0, index + marker.length - 1);
    if (hasNativeCode(packageDir))
      throw new Error(
        `${appName} would bundle ${moduleName}, which has native code the Shell doesn't share ` +
          `(imported from ${path.relative(appDir, context.originModulePath)}). ` +
          'Share it from the Shell: add it to apps/shell/package.json and to this app, or to ' +
          'TRANSITIVE or DEEP_IMPORTS in scripts/federation.cjs.',
      );
    return resolution;
  };
}

module.exports = {shellShared, consumerShared, nativeBoundaryResolver};

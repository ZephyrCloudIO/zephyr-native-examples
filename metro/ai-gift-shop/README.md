# The AI Gift Shop

An Expo app split with Module Federation into a Native Shell, a Host and a remote: a shop selling squishes of seven AI labs' mascots. It shows how Metro, React Native, Expo and Module Federation fit together, and what crosses each boundary. Zephyr isn't wired in yet: every bundle comes from a local Metro.

| App                    | Directory              | Role                                                                        | Metro | Native code |
| ---------------------- | ---------------------- | --------------------------------------------------------------------------- | ----: | ----------- |
| `gift_shell`           | `apps/shell`           | The store binary. Links the native modules, loads the Host, no shop UI.     |  8081 | Yes         |
| `gift_host`            | `apps/host`            | The shop: navigation, catalog, cart, product pages, the Under the hood tab. |  8082 | No          |
| `gift_recommendations` | `apps/recommendations` | The "You might also like" carousel on product pages and in the cart.        |  8083 | No          |

Two workspace packages hold what the apps have in common:

- `packages/contracts` (`@ai-gift-shop/contracts`): the types and React contexts that cross the boundaries. Shared as a singleton.
- `packages/ui` (`@ai-gift-shop/ui`): design tokens for light and dark mode, `formatPrice`, and the boundary outline. Not shared: each app bundles its own copy.

## Running it

From the repository root, `pnpm install`. Then, from `metro/ai-gift-shop`:

```bash
pnpm dev       # the three Metro servers, on 8081, 8082 and 8083
pnpm ios       # builds the Shell with `expo run:ios` and installs it on a simulator
pnpm android   # the same on an Android emulator; run `pnpm adbreverse` first
```

The Shell uses Continuous Native Generation: `expo run:*` generates `apps/shell/ios` and `apps/shell/android` from `app.json`, and both are gitignored. Rebuild the Shell after changing its native dependencies; changes to the Host, the remote or the packages only need a reload.

`pnpm typecheck` checks every app and package. `pnpm images` redraws the squishes (see [Images](#images)).

## Boundaries

```mermaid
flowchart TB
  subgraph shell["gift_shell · store binary"]
    natives["expo-haptics · expo-sqlite · expo-image<br/>react-native-screens · safe-area-context"]
    services["ShellServicesContext<br/>haptics · storage"]
    safearea["SafeAreaProvider"]
  end
  subgraph host["gift_host · the shop"]
    nav["React Navigation"]
    catalog["CatalogContext"]
    cart["CartContext"]
  end
  subgraph recs["gift_recommendations"]
    carousel["Recommendations"]
  end
  shell -- "loads gift_host/App" --> host
  host -- "loads gift_recommendations/Recommendations" --> recs
  services -. context .-> cart
  catalog -. context .-> carousel
  cart -. context .-> carousel
  carousel -- "onSelectProduct(id)" --> nav
  carousel -- "cart.add(id, 'gift_recommendations')" --> cart
```

Each app talks to the next through `@ai-gift-shop/contracts`, and there are two ways across:

- **Context, for app-wide state and services.** The provider sits in the app that owns the state; consumers in any bundle read it with a hook (`useShellServices`, `useCatalog`, `useCart`).
- **Props, for things that depend on where a component is placed.** The Host renders the remote with `productId`, `excludeProductIds`, `title`, `showBoundary` and an `onSelectProduct` callback.

| From → to            | What crosses                                             | How                                                                                                                   |
| -------------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Shell → Host, remote | Haptics, key/value storage, the binary's dependency list | `ShellServicesContext`                                                                                                |
| Shell → Host, remote | Safe-area insets                                         | `SafeAreaProvider`; the shared `react-native-safe-area-context` makes the Shell's provider the one every bundle reads |
| Host → remote        | Catalog, cart                                            | `CatalogContext`, `CartContext`                                                                                       |
| Host → remote        | Anchor product, exclusions, title, boundary outline      | Props                                                                                                                 |
| Remote → Host        | "Open this product"                                      | `onSelectProduct` prop: navigation stays in the Host, and the remote never imports a navigator                        |
| Remote → Host        | "Add this to the cart"                                   | `cart.add(id, 'gift_recommendations')`: the Host's toast names the app it came from                                   |

A React context only connects a provider and a consumer created from the same `createContext` call. That's why `@ai-gift-shop/contracts` is shared as a singleton: a copy bundled into the Host would hold different context objects and never see the Shell's provider. Because the Shell provides it, the contracts package ships with the store binary, so keep its runtime part (contexts and hooks) small and stable; its types are erased at build time and can change freely.

Native modules reach the Host and the remote in two ways:

- **Imported directly, shared from the Shell.** `expo-image`, `react-native-screens` and `react-native-safe-area-context`: the Host and the remote import them as usual, and Module Federation hands them the Shell's copy.
- **Behind a Shell service.** `expo-haptics` and `expo-sqlite`: only the Shell imports them. The Host persists its cart with `useShellServices().storage` and buzzes with `.haptics`, so the Shell decides how those work, and the Host runs on any Shell that provides the services.

**Under the hood** (third tab) shows this at runtime: each app's bundle URL, the shared modules and which app provided them, and which native packages are shared or kept behind services. Its **Show app boundaries** switch outlines what each app renders in its color.

Failures stay inside their boundary. If the recommendations remote can't be loaded, the Host shows a placeholder where the carousel would be and the rest of the shop works. If the Host can't be loaded, the Shell shows a retry screen.

## Shared modules and native dependencies

Only the Shell ships in a binary, so only it can link native code. `scripts/federation.cjs` derives every app's Module Federation `shared` config from the apps' `package.json` files:

- The Shell provides, eagerly: `react`, `@ai-gift-shop/contracts`, and each package with native code (an Android project, a podspec or an Expo module config) that the Host or the remote depends on. It also provides `expo-modules-core`, which comes with `expo` and which `expo-image` imports.
- The Host and the remote take what they depend on from the Shell (`import: false`), at the Shell's version.
- A Host or remote that depends on a native package the Shell doesn't provide, or on another version of one, fails when Metro loads its config. A dependency that imports such a package without declaring it fails the build, naming the package and the importing file (`nativeBoundaryResolver`).
- JavaScript-only packages that hold no cross-bundle state stay out of the share scope and are bundled per app: React Navigation in the Host, `@ai-gift-shop/ui` in every app.

`scripts/metro.cjs` builds each app's Metro config from Expo's default config, so each `metro.config.js` only lists the app's own federation settings (name, `exposes`, `remotes`).

These are build-time checks. A Host built against one Shell can still reach an older installed Shell, so ship bundles only to Shells with the same native dependencies.

## Expo and Module Federation

A few things differ from a React Native CLI or Rock setup:

- **Federation runtime in the Shell's entry.** `apps/shell/index.js` imports `mf:init-host` and `mf:async-require` itself. Expo's dev client requests `/.expo/.virtual-metro-entry`, which `@module-federation/metro` doesn't recognize as the host entry, so it wouldn't add them.
- **Serving from the app.** Expo serves an app in a monorepo from the workspace root, while the federation plugin writes a remote's entry relative to the app. The Host and the remote set `server.unstable_serverRoot` to their own directory.
- **Plugin flags.** `unstable_patchInitializeCore` is off: React Native 0.88 runs `react-native/setup-env` and never imports `InitializeCore`, so there's nothing to patch.
- **Share strategy.** The Host and the remote use `loaded-first`. With `version-first`, the Host would fetch every remote's entry while it initializes, and one remote being down would fail the whole Host.
- **Metro version.** Expo SDK 58 runs Metro 0.87.1 and `@module-federation/metro` declares `^0.82.1`. Each app pins Metro 0.87.1, the root `package.json` allows that version through `peerDependencyRules`, and `expo.install.exclude` keeps `expo install --check` from asking for another one.

The root `package.json` patches three packages (`pnpm.patchedDependencies`):

| Patch                                   | Why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@module-federation__metro@2.9.5.patch` | Two fixes for a remote nested under a Host. A remote's `init` loaded every package in the share scope it was given, including ones it never declared, and failed with `undefined is not a function`; it now loads only its own. And `__METRO_GLOBAL_PREFIX__`, which each bundle sets as a global when it runs, named the most recently loaded remote: the Host then loaded its own split bundles through the remote's loader, from the remote's server. The Babel plugin now inlines each bundle's prefix. |
| `expo@58.1.0.patch`                     | Expo's HMR client registered bundles from every dev server with its own, and the Shell's Metro exited with `UnableToResolveError` when the app loaded a bundle from the Host's server. Proposed upstream in [expo/expo#54315](https://github.com/expo/expo/pull/54315).                                                                                                                                                                                                                                     |
| `expo-modules-jsi@58.0.24.patch`        | Swift 6.2.4 (Xcode 26.3) rejects sending a pointer into an isolated closure in `JavaScriptObject.swift` ([expo/expo#52754](https://github.com/expo/expo/issues/52754)); the package's own `UncheckedSendableBox` carries it.                                                                                                                                                                                                                                                                                |

In development, each remote's entry also bundles React Native's HMR client internals, which `@module-federation/metro` gives every remote so it can hot-reload from its own server. Release bundles built with `bundle-mf-remote` replace them with a shim.

## Images

The squishes are original drawings in each lab's brand colors, without logos, made by `scripts/render-images.mjs`. It renders them to WebP and writes them as data URIs to `apps/host/src/catalog/images.ts`, and renders the Shell's app icon to `apps/shell/assets/icon.png`.

They are inlined rather than `require`d because `@module-federation/metro` resolves an image bundled in a remote against the Shell's dev server, where it doesn't exist. Inline, an image ships and updates with the Host.

## Not yet

- **Zephyr.** Every bundle comes from a local Metro. Publishing the Host and the remote, and pointing the Shell at Zephyr environments, comes next.
- **Release builds.** A Release Shell needs its JavaScript bundled with `bundle-mf-host` from the native build, and the Host and the remote published somewhere it can reach.

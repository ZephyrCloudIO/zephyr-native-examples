/**
 * Reads the Module Federation runtime's state for the Under the hood screen. These are runtime
 * internals (@module-federation/metro records each bundle's entry URL in `__NATIVE__`), so they
 * are typed here rather than taken from the runtime's public types.
 */
type SharedEntry = {from?: string; loaded?: boolean; useIn?: string[]};

type FederationGlobal = {
  __NATIVE__?: Record<string, {origin?: string}>;
  __INSTANCES__?: Array<{
    name: string;
    shareScopeMap?: Record<string, Record<string, Record<string, SharedEntry>>>;
  }>;
};

function federation(): FederationGlobal | undefined {
  return (globalThis as {__FEDERATION__?: FederationGlobal}).__FEDERATION__;
}

/** The URL a bundle was loaded from, once it has been. */
export function bundleOrigin(name: string): string | undefined {
  return federation()?.__NATIVE__?.[name]?.origin;
}

export type SharedModule = {
  name: string;
  version: string;
  from: string;
  loaded: boolean;
  usedBy: string[];
};

/** The modules in the default share scope, as this Host's federation instance sees them. */
export function sharedModules(): SharedModule[] {
  const instance = federation()?.__INSTANCES__?.find(
    candidate => candidate.name === 'gift_host',
  );
  const scope = instance?.shareScopeMap?.default ?? {};
  return Object.entries(scope)
    .flatMap(([name, versions]) =>
      Object.entries(versions).map(([version, entry]) => ({
        name,
        version,
        from: entry.from ?? '?',
        loaded: entry.loaded === true,
        usedBy: entry.useIn ?? [],
      })),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}

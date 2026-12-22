# Active Support remediation blocker

[Dependabot alert 4](https://github.com/ZephyrCloudIO/zephyr-native-examples/security/dependabot/4)
flags Active Support 7.2.4 in the Native Shell's CocoaPods bundle. The
[upstream advisory](https://github.com/advisories/GHSA-8474-xrp6-wh69)
requires Active Support 8.0.5.2 or later on the 8.0 release line, or 8.1.4.1
or later on the 8.1 release line. No fixed 7.x release is listed.

The locked CocoaPods Core 1.15.2 requires Active Support `>= 5.0, < 8`.
The [released CocoaPods Core 1.17.0](https://rubygems.org/gems/cocoapods-core/versions/1.17.0)
still declares the same upper bound. Its
[published dependency metadata](https://rubygems.org/api/v2/rubygems/cocoapods-core/versions/1.17.0.json)
therefore excludes every currently patched release. Merely raising the
Gemfile's Active Support lower bound would make the bundle unsatisfiable.

This document does not fix the vulnerability. Keep the alert open. Do not
remove the lockfile, bypass the resolver, or describe the development-only
CocoaPods use as proof that the dependency is patched. The advisory's
Action Cable attack path is not evidence of reachability in this example;
no application-specific reachability determination has been made.

A supported remediation needs a released CocoaPods Core that accepts a
patched Active Support version, or an upstream-supported security backport
on a compatible release line. Recheck the upstream constraint before making
that upgrade. A temporary fork would need an explicit maintenance owner and
compatibility verification; none is introduced here.

Acceptance criteria:

- Given a supported CocoaPods dependency graph, when Bundler resolves the
  Native Shell's Gemfile, then it locks a version outside the advisory's
  affected ranges without removing or weakening dependency constraints.
- Given that resolved bundle, when the existing native example's iOS pods
  and build checks run in a short-lived test environment, then they pass
  with the repository's supported Ruby and Xcode versions.
- Given the remediation on the default branch, when Dependabot rescans its
  lockfile, then alert 4 is fixed rather than dismissed.

Evidence checked on 22 December 2026. This is a dependency compatibility
blocker, not an accepted security exception or a risk-acceptance decision.

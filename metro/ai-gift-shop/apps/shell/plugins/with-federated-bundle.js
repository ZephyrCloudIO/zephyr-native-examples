const fs = require('node:fs');
const path = require('node:path');
const {withAppBuildGradle, withDangerousMod} = require('expo/config-plugins');

/**
 * Release builds bundle the Shell's JavaScript with React Native CLI's `bundle-mf-host`
 * (react-native.config.js) instead of Expo's `export:embed`, which doesn't run Module Federation.
 * That command is also the Shell's Zephyr build: it resolves the Host from Zephyr and uploads the
 * Shell. Debug builds load the JavaScript from Metro and don't run either.
 *
 * Temporary: module-federation/core#5367 adds this config plugin to
 * `@module-federation/metro-plugin-rnc-cli`; once released, app.json lists that package in
 * `plugins` instead of this file.
 */
const IOS_BUNDLE_ENV = `
# Module Federation host bundle (plugins/with-federated-bundle.js)
export BUNDLE_COMMAND=bundle-mf-host
export CLI_PATH=node_modules/@react-native-community/cli/build/bin.js
`;

module.exports = function withFederatedBundle(config) {
  config = withDangerousMod(config, [
    'ios',
    async modConfig => {
      const envPath = path.join(
        modConfig.modRequest.platformProjectRoot,
        '.xcode.env',
      );
      const contents = fs.readFileSync(envPath, 'utf8');
      if (!contents.includes('BUNDLE_COMMAND=bundle-mf-host'))
        fs.writeFileSync(envPath, `${contents.trimEnd()}\n${IOS_BUNDLE_ENV}`);
      return modConfig;
    },
  ]);

  return withAppBuildGradle(config, modConfig => {
    let contents = modConfig.modResults.contents;
    const command = 'bundleCommand = "export:embed"';
    const cliFile = /cliFile = new File\(\[[^\n]*@expo\/cli[^\n]*\n/;
    if (!contents.includes(command) || !cliFile.test(contents))
      throw new Error(
        "with-federated-bundle: android/app/build.gradle no longer has Expo's bundleCommand/cliFile lines",
      );
    contents = contents.replace(command, 'bundleCommand = "bundle-mf-host"');
    contents = contents.replace(
      cliFile,
      'cliFile = new File(rootDir, "../node_modules/@react-native-community/cli/build/bin.js")\n',
    );
    modConfig.modResults.contents = contents;
    return modConfig;
  });
};

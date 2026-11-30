const {remoteConfig} = require('../../scripts/metro.cjs');

module.exports = remoteConfig(__dirname, {
  name: 'gift_host',
  filename: 'gift_host.bundle',
  exposes: {'./App': './src/App.tsx'},
  remotes: {
    gift_recommendations:
      'gift_recommendations@http://localhost:8083/mf-manifest.json',
  },
});

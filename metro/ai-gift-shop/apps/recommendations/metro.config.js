const {remoteConfig} = require('../../scripts/metro.cjs');

module.exports = remoteConfig(__dirname, {
  name: 'gift_recommendations',
  filename: 'gift_recommendations.bundle',
  exposes: {'./Recommendations': './src/Recommendations.tsx'},
});

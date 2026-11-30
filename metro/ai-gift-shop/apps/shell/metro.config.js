const {shellConfig} = require('../../scripts/metro.cjs');

module.exports = shellConfig(__dirname, {
  name: 'gift_shell',
  remotes: {gift_host: 'gift_host@http://localhost:8082/mf-manifest.json'},
});

const { getDefaultConfig } = require('expo/metro-config');

// Expo's default config detects the pnpm workspace on its own (watch folders and
// node_modules lookup), so no manual watchFolders / nodeModulesPaths here.
const config = getDefaultConfig(__dirname);

// Keep Metro away from the other apps and their build output. `[\\/]` matches both
// Windows and POSIX path separators — a plain `\/` never matches on Windows, which
// left the old block list doing nothing.
const sep = '[\\\\/]';
const blocked = ['apps' + sep + 'api', 'apps' + sep + 'admin-web', 'apps' + sep + 'salon-mobile', 'infra', '\\.git'];

config.resolver.blockList = [
  ...[].concat(config.resolver.blockList ?? []),
  ...blocked.map((dir) => new RegExp(sep + dir + sep + '.*')),
];

module.exports = config;

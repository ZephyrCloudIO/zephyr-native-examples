import assert from 'node:assert/strict';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';

const requireFromShell = createRequire(
  new URL(
    '../metro/native-shell/apps/native-shell/package.json',
    import.meta.url,
  ),
);
const requireFromMetro = createRequire(requireFromShell.resolve('metro'));
const {getAssetData, getAssetSize} = requireFromMetro('./Assets');
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRz8AAAAASUVORK5CYII=',
  'base64',
);

test('Metro reads image dimensions from an in-memory PNG', () => {
  assert.deepEqual(getAssetSize('png', png, 'pixel.png'), {
    width: 1,
    height: 1,
  });
});

test('Metro reads a PNG file when constructing bundle asset metadata', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'metro-assets-'));
  t.after(() => rm(directory, {recursive: true, force: true}));
  const file = join(directory, 'pixel.png');
  await writeFile(file, png);

  const asset = await getAssetData(file, 'pixel.png', [], null, '/assets');

  assert.equal(asset.width, 1);
  assert.equal(asset.height, 1);
  assert.deepEqual(asset.files, [file]);
});

test('Metro still rejects empty image assets', () => {
  assert.throws(() => getAssetSize('png', Buffer.alloc(0), 'empty.png'), {
    message: 'Image asset `empty.png` cannot be an empty file.',
  });
});

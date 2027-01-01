// Expo SDK 54 uses the node-tar v7 writable-stream API. Use the fixed
// node-tar v8 extraction API instead, preserving filtering, entry renaming,
// checksum calculation and strip behavior. Refuse unknown call-site changes.
const fs = require('node:fs');
const path = require('node:path');
const {createRequire} = require('node:module');
const expoRequire = createRequire(require.resolve('expo/package.json'));
const cliPackage = expoRequire.resolve('@expo/cli/package.json');
const cli = require(cliPackage);
const target = path.join(path.dirname(cliPackage), 'build/src/utils/npm.js');
const original = `    await pipeline(stream, transformStream, (0, _tar().extract)({
        cwd,
        filter,
        onentry: (0, _createFileTransform.createEntryResolver)(name),
        strip: strip ?? 1
    }, fileList));`;
const patched = `    await Promise.all([
        pipeline(stream, transformStream),
        (0, _tar().extract)({
            input: transformStream,
            cwd,
            filter,
            onEntry: (0, _createFileTransform.createEntryResolver)(name),
            strip: strip ?? 1
        }, fileList)
    ]);`;
const source = fs.readFileSync(target, 'utf8');
if (cli.version !== '54.0.28') throw Error('Review tar compatibility patch for Expo CLI '+cli.version);
if (source.includes(patched)) console.log('Expo tar compatibility already applied.');
else {
  if (source.split(original).length !== 2) throw Error('Expo tar compatibility: unsupported extraction implementation.');
  fs.writeFileSync(target, source.replace(original, patched));
  console.log('Expo tar v8 compatibility applied.');
}

// Metro 0.83 passes a filename for ordinary images. image-size 2 needs bytes.
const assets = path.join(path.dirname(require.resolve('metro/package.json')), 'src/Assets.js');
const metro = fs.readFileSync(assets, 'utf8');
const oldInput = '(0, _imageSize.default)(isImageInput)';
const bytesInput = "(0, _imageSize.default)(typeof isImageInput === 'string' ? _fs.default.readFileSync(isImageInput) : isImageInput)";
if (!metro.includes(bytesInput)) {
  if (metro.split(oldInput).length !== 2) throw Error('Review Metro image-size compatibility');
  fs.writeFileSync(assets, metro.replace(oldInput, bytesInput));
}

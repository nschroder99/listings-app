import { build } from 'esbuild'; import { gzipSync } from 'zlib'; import { readFileSync } from 'fs';
await build({ entryPoints: ['vendor.entry.js'], outfile: '../vendor.js', bundle: true, minify: true, format: 'iife', target: 'es2020', legalComments: 'none' });
console.log('vendor.js gz', gzipSync(readFileSync('../vendor.js')).length);

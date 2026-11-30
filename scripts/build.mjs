import { copyFile, cp, mkdir } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const output = new URL('dist-synthetic/', root);
await mkdir(output, { recursive: true });
await cp(new URL('site/', root), output, { recursive: true });
await copyFile(new URL('words.json', root), new URL('words.json', output));
console.log(`靜態網站已輸出到 ${output.pathname}`);

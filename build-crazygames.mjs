import { execSync } from 'child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'fs';
import { platform } from 'os';
import path from 'path';
import { deflateRawSync } from 'zlib';

const isWin = platform() === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

if (!existsSync('node_modules')) {
  console.log('Installing dependencies...');
  execSync(`${npmCmd} install --legacy-peer-deps`, { stdio: 'inherit' });
}

console.log('Building production bundle in dist/ ...');
execSync(`${npmCmd} run build`, { stdio: 'inherit' });

const aistudioDir = path.join('dist', 'assets', 'aistudio');
if (existsSync(aistudioDir)) {
  rmSync(aistudioDir, { recursive: true, force: true });
}
const copiedZipInDist = path.join('dist', 'aethervale-crazygames.zip');
if (existsSync(copiedZipInDist)) {
  rmSync(copiedZipInDist, { force: true });
}

// Pure Node.js PKZIP writer (zero external zip/PowerShell tools required)
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function walkFiles(dir, baseDir = dir) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      results.push(...walkFiles(full, baseDir));
    } else if (st.isFile()) {
      const rel = path.relative(baseDir, full).split(path.sep).join('/');
      if (!rel.endsWith('.zip')) {
        results.push({ full, rel });
      }
    }
  }
  return results;
}

function createZipBuffer(sourceDir) {
  const files = walkFiles(sourceDir);
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { full, rel } of files) {
    const raw = readFileSync(full);
    const compressed = deflateRawSync(raw, { level: 6 });
    const crc = crc32(raw);
    const nameBuf = Buffer.from(rel, 'utf8');

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0x5421, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5421, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    localParts.push(localHeader, nameBuf, compressed);
    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralBuffer = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuffer.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuffer, eocd]);
}

const zipBuffer = createZipBuffer('dist');
writeFileSync('aethervale-crazygames.zip', zipBuffer);
mkdirSync('public', { recursive: true });
writeFileSync(path.join('public', 'aethervale-crazygames.zip'), zipBuffer);

console.log(`[DONE] Created aethervale-crazygames.zip (${(zipBuffer.length / 1024).toFixed(1)} KB). Upload directly to developer.crazygames.com!`);

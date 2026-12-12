import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export interface ZipEntryInput {
  name: string;
  data: Buffer;
  isDirectory?: boolean;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

// MS-DOS date/time: 2022-01-01 12:00:00 (universally accepted by Windows zipfldr.dll)
const DOS_MOD_TIME = 0x6000;
const DOS_MOD_DATE = 0x5421;
const DOS_ATTR_FILE = 0x00000020; // FILE_ATTRIBUTE_ARCHIVE
const DOS_ATTR_DIR = 0x00000010; // FILE_ATTRIBUTE_DIRECTORY

export function createZipArchive(entries: ZipEntryInput[]): Buffer {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const isDir = Boolean(entry.isDirectory) || entry.name.endsWith('/');
    const normalizedName = isDir
      ? entry.name.endsWith('/')
        ? entry.name
        : `${entry.name}/`
      : entry.name.replace(/\\/g, '/');
    const nameBuf = Buffer.from(normalizedName, 'utf8');

    const rawData = isDir ? Buffer.alloc(0) : entry.data;
    const crc = isDir ? 0 : crc32(rawData);
    const deflated = isDir ? Buffer.alloc(0) : zlib.deflateRawSync(rawData);

    // Use STORE (0) for directories or when DEFLATE doesn't shrink small binary assets (e.g., PNG icons)
    const useDeflate = !isDir && deflated.length < rawData.length;
    const payload = useDeflate ? deflated : rawData;
    const method = useDeflate ? 8 : 0;
    const versionNeeded = useDeflate ? 20 : 10;
    const externalAttrs = isDir ? DOS_ATTR_DIR : DOS_ATTR_FILE;

    // Local file header (30 bytes + name)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(versionNeeded, 4);
    localHeader.writeUInt16LE(0, 6); // general purpose bit flag
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(DOS_MOD_TIME, 10);
    localHeader.writeUInt16LE(DOS_MOD_DATE, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(rawData.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra field length

    localChunks.push(localHeader, nameBuf, payload);

    // Central directory file header (46 bytes + name)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by: MS-DOS (0) + PKZIP 2.0 (20)
    centralHeader.writeUInt16LE(versionNeeded, 6);
    centralHeader.writeUInt16LE(0, 8); // flags
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(DOS_MOD_TIME, 12);
    centralHeader.writeUInt16LE(DOS_MOD_DATE, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(rawData.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra field length
    centralHeader.writeUInt16LE(0, 32); // file comment length
    centralHeader.writeUInt16LE(0, 34); // disk number start
    centralHeader.writeUInt16LE(0, 36); // internal file attributes
    centralHeader.writeUInt32LE(externalAttrs, 38); // MS-DOS attributes required by Windows Explorer
    centralHeader.writeUInt32LE(offset, 42); // relative offset of local header

    centralChunks.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDir = Buffer.concat(centralChunks);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(centralDir.length, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, centralDir, endRecord]);
}

export function collectExtensionEntries(
  extensionRoot: string,
  prefix = 'tryfirst-link-guard'
): ZipEntryInput[] {
  const results: ZipEntryInput[] = [
    {
      name: `${prefix}/`,
      data: Buffer.alloc(0),
      isDirectory: true,
    },
  ];

  const walk = (dir: string, relBase: string) => {
    const items = fs
      .readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const item of items) {
      const fullPath = path.join(dir, item.name);
      const relPath = relBase ? `${relBase}/${item.name}` : item.name;
      if (item.isDirectory()) {
        results.push({
          name: `${prefix}/${relPath}/`,
          data: Buffer.alloc(0),
          isDirectory: true,
        });
        walk(fullPath, relPath);
      } else if (item.isFile()) {
        results.push({
          name: `${prefix}/${relPath}`,
          data: fs.readFileSync(fullPath),
          isDirectory: false,
        });
      }
    }
  };
  walk(extensionRoot, '');
  return results;
}

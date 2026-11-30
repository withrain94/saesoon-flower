import "server-only";

import { createDecipheriv, createHash } from "node:crypto";

/**
 * 비밀번호로 잠긴 엑셀(.xlsx) 풀기 — 네이버 스마트플레이스 "예약자 관리" 엑셀이 이렇게 잠겨서 내려옴.
 * Office 표준(ECMA-376 Agile Encryption): 겉은 옛 오피스 상자(CFB) 안에 EncryptionInfo(XML) + EncryptedPackage(AES).
 * 푼 결과는 보통 .xlsx(zip) 바이트. 파일·비밀번호는 저장하지 않음.
 */

export type DecryptResult = { ok: true; data: Uint8Array } | { ok: false; code: "notEncrypted" | "unsupported" | "wrongPassword" };

const CFB_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const END_OF_CHAIN = 0xfffffffe;
const FREE = 0xffffffff;

export function isOfficeEncrypted(bytes: Uint8Array) {
  return CFB_SIGNATURE.every((value, index) => bytes[index] === value);
}

/** 옛 오피스 상자(CFB)에서 이름으로 스트림 꺼내기 */
function readCfbStreams(bytes: Uint8Array): Map<string, Buffer> {
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const sectorSize = 1 << buf.readUInt16LE(0x1e);
  const miniSectorSize = 1 << buf.readUInt16LE(0x20);
  const fatSectorCount = buf.readUInt32LE(0x2c);
  const firstDirSector = buf.readUInt32LE(0x30);
  const miniCutoff = buf.readUInt32LE(0x38);
  const firstMiniFatSector = buf.readUInt32LE(0x3c);
  let difatSector = buf.readUInt32LE(0x44);

  const sectorOffset = (sector: number) => (sector + 1) * sectorSize;
  const fatSectors: number[] = [];
  for (let i = 0; i < 109 && fatSectors.length < fatSectorCount; i++) fatSectors.push(buf.readUInt32LE(0x4c + i * 4));
  while (fatSectors.length < fatSectorCount && difatSector !== END_OF_CHAIN && difatSector !== FREE) {
    const base = sectorOffset(difatSector);
    const perSector = sectorSize / 4 - 1;
    for (let i = 0; i < perSector && fatSectors.length < fatSectorCount; i++) fatSectors.push(buf.readUInt32LE(base + i * 4));
    difatSector = buf.readUInt32LE(base + perSector * 4);
  }
  const fat: number[] = [];
  for (const sector of fatSectors) {
    const base = sectorOffset(sector);
    for (let i = 0; i < sectorSize / 4; i++) fat.push(buf.readUInt32LE(base + i * 4));
  }

  const chain = (start: number, table: number[]) => {
    const sectors: number[] = [];
    for (let sector = start; sector !== END_OF_CHAIN && sector !== FREE && sectors.length <= table.length; sector = table[sector]) {
      sectors.push(sector);
    }
    return sectors;
  };
  const readChain = (start: number) => Buffer.concat(chain(start, fat).map((s) => buf.subarray(sectorOffset(s), sectorOffset(s) + sectorSize)));

  const directory = readChain(firstDirSector);
  const entries: { name: string; type: number; start: number; size: number }[] = [];
  for (let offset = 0; offset + 128 <= directory.length; offset += 128) {
    const nameLength = directory.readUInt16LE(offset + 0x40);
    const name = directory.subarray(offset, offset + Math.max(0, nameLength - 2)).toString("utf16le");
    entries.push({
      name,
      type: directory[offset + 0x42],
      start: directory.readUInt32LE(offset + 0x74),
      size: directory.readUInt32LE(offset + 0x78),
    });
  }
  const root = entries.find((entry) => entry.type === 5);
  const miniStream = root ? readChain(root.start) : Buffer.alloc(0);
  const miniFatBytes = firstMiniFatSector === END_OF_CHAIN ? Buffer.alloc(0) : readChain(firstMiniFatSector);
  const miniFat: number[] = [];
  for (let i = 0; i + 4 <= miniFatBytes.length; i += 4) miniFat.push(miniFatBytes.readUInt32LE(i));

  const streams = new Map<string, Buffer>();
  for (const entry of entries) {
    if (entry.type !== 2) continue;
    const data =
      entry.size < miniCutoff
        ? Buffer.concat(chain(entry.start, miniFat).map((s) => miniStream.subarray(s * miniSectorSize, (s + 1) * miniSectorSize)))
        : readChain(entry.start);
    streams.set(entry.name, data.subarray(0, entry.size));
  }
  return streams;
}

const HASHES: Record<string, string> = { SHA512: "sha512", SHA384: "sha384", SHA256: "sha256", SHA1: "sha1" };
const attr = (xml: string, tag: string, name: string) =>
  new RegExp(`<(?:\\w+:)?${tag}\\b[^>]*\\b${name}="([^"]*)"`).exec(xml)?.[1] ?? null;

const BLOCK_KEY_ENCRYPTED_KEY = Buffer.from([0x14, 0x6e, 0x0b, 0xe7, 0xab, 0xac, 0xd0, 0xd6]);
const BLOCK_KEY_VERIFIER_INPUT = Buffer.from([0xfe, 0xa7, 0xd2, 0x76, 0x3b, 0x4b, 0x9e, 0x79]);
const BLOCK_KEY_VERIFIER_VALUE = Buffer.from([0xd7, 0xaa, 0x0f, 0x6d, 0x30, 0x61, 0x34, 0x4e]);

const fitTo = (value: Buffer, length: number) =>
  value.length >= length ? value.subarray(0, length) : Buffer.concat([value, Buffer.alloc(length - value.length, 0x36)]);

function aesDecrypt(key: Buffer, iv: Buffer, data: Buffer) {
  const decipher = createDecipheriv(`aes-${key.length * 8}-cbc`, key, iv);
  decipher.setAutoPadding(false);
  return Buffer.concat([decipher.update(data), decipher.final()]);
}

export function decryptOfficeFile(bytes: Uint8Array, password: string): DecryptResult {
  if (!isOfficeEncrypted(bytes)) return { ok: false, code: "notEncrypted" };
  let streams: Map<string, Buffer>;
  try {
    streams = readCfbStreams(bytes);
  } catch {
    return { ok: false, code: "unsupported" };
  }
  const info = streams.get("EncryptionInfo");
  const pkg = streams.get("EncryptedPackage");
  if (!info || !pkg || info.length < 8) return { ok: false, code: "notEncrypted" };
  // 4.4 = Agile (지금 엑셀·네이버가 쓰는 방식). 옛 방식(3.2 등)은 지원 안 함
  if (info.readUInt16LE(0) !== 4 || info.readUInt16LE(2) !== 4) return { ok: false, code: "unsupported" };
  const xml = info.subarray(8).toString("utf8");

  const keyHash = HASHES[attr(xml, "keyData", "hashAlgorithm") ?? ""];
  const keySalt = attr(xml, "keyData", "saltValue");
  const blockSize = Number(attr(xml, "keyData", "blockSize"));
  const pwHash = HASHES[attr(xml, "encryptedKey", "hashAlgorithm") ?? ""];
  const pwSalt = attr(xml, "encryptedKey", "saltValue");
  const spinCount = Number(attr(xml, "encryptedKey", "spinCount"));
  const keyBits = Number(attr(xml, "encryptedKey", "keyBits"));
  const encryptedKeyValue = attr(xml, "encryptedKey", "encryptedKeyValue");
  const verifierInput = attr(xml, "encryptedKey", "encryptedVerifierHashInput");
  const verifierValue = attr(xml, "encryptedKey", "encryptedVerifierHashValue");
  if (!keyHash || !keySalt || !pwHash || !pwSalt || !encryptedKeyValue || !spinCount || !keyBits || !blockSize) {
    return { ok: false, code: "unsupported" };
  }

  const salt = Buffer.from(pwSalt, "base64");
  const hash = (algorithm: string, ...parts: Buffer[]) => {
    const h = createHash(algorithm);
    for (const part of parts) h.update(part);
    return h.digest();
  };
  let h = hash(pwHash, salt, Buffer.from(password, "utf16le"));
  const counter = Buffer.alloc(4);
  for (let i = 0; i < spinCount; i++) {
    counter.writeUInt32LE(i, 0);
    h = hash(pwHash, counter, h);
  }
  const keyLength = keyBits / 8;
  const derive = (blockKey: Buffer) => fitTo(hash(pwHash, h, blockKey), keyLength);

  // 비밀번호 확인 (틀리면 여기서 걸림)
  if (verifierInput && verifierValue) {
    const input = aesDecrypt(derive(BLOCK_KEY_VERIFIER_INPUT), salt, Buffer.from(verifierInput, "base64"));
    const expected = aesDecrypt(derive(BLOCK_KEY_VERIFIER_VALUE), salt, Buffer.from(verifierValue, "base64"));
    const actual = hash(pwHash, input.subarray(0, salt.length));
    if (!actual.equals(expected.subarray(0, actual.length))) return { ok: false, code: "wrongPassword" };
  }

  let secretKey: Buffer;
  try {
    secretKey = aesDecrypt(derive(BLOCK_KEY_ENCRYPTED_KEY), salt, Buffer.from(encryptedKeyValue, "base64")).subarray(0, keyLength);
  } catch {
    return { ok: false, code: "wrongPassword" };
  }

  const dataSalt = Buffer.from(keySalt, "base64");
  const size = Number(pkg.readBigUInt64LE(0));
  const body = pkg.subarray(8);
  const SEGMENT = 4096;
  const parts: Buffer[] = [];
  const index = Buffer.alloc(4);
  for (let offset = 0, segment = 0; offset < body.length; offset += SEGMENT, segment++) {
    index.writeUInt32LE(segment, 0);
    const iv = fitTo(hash(keyHash, dataSalt, index), blockSize);
    let chunk = body.subarray(offset, Math.min(offset + SEGMENT, body.length));
    if (chunk.length % blockSize) chunk = Buffer.concat([chunk, Buffer.alloc(blockSize - (chunk.length % blockSize))]);
    parts.push(aesDecrypt(secretKey, iv, chunk));
  }
  const data = Buffer.concat(parts).subarray(0, size);
  // 풀린 결과는 zip(PK)이어야 함 — 아니면 비밀번호가 틀린 것
  if (data[0] !== 0x50 || data[1] !== 0x4b) return { ok: false, code: "wrongPassword" };
  return { ok: true, data: new Uint8Array(data) };
}

import CryptoJS from 'crypto-js';
import * as fflate from 'fflate';

// The payload structure for each chunk
export interface ChunkPayload {
  i: number; // chunk index
  t: number; // total chunks
  d: string; // base64 data
  f: string; // file name (only in first chunk to save space, or all)
  m: string; // mime type
  id: string; // unique transfer id
}

// 1. Compress file (Uint8Array) -> Uint8Array
export function compressData(data: Uint8Array): Uint8Array {
  return fflate.zlibSync(data, { level: 9 });
}

// 2. Decompress file
export function decompressData(data: Uint8Array): Uint8Array {
  return fflate.unzlibSync(data);
}

// 3. Encrypt data (Uint8Array) -> Base64 String
export function encryptData(data: Uint8Array, secret: string): string {
  const wordarray = CryptoJS.lib.WordArray.create(data as any);
  const encrypted = CryptoJS.AES.encrypt(wordarray, secret);
  return encrypted.toString();
}

// 4. Decrypt data (Base64 String) -> Uint8Array
export function decryptData(cipherText: string, secret: string): Uint8Array {
  const decrypted = CryptoJS.AES.decrypt(cipherText, secret);
  // Convert WordArray to Uint8Array
  const words = decrypted.words;
  const sigBytes = decrypted.sigBytes;
  const u8 = new Uint8Array(sigBytes);
  for (let i = 0; i < sigBytes; i++) {
    const byte = (words[i >>> 2] >>> (24 - (i % 4) * 8)) & 0xff;
    u8[i] = byte;
  }
  return u8;
}

// 5. Chunk the Base64 string into smaller pieces
// Using ~500 chars per chunk to ensure QR codes scan quickly
export function createChunks(base64Data: string, fileName: string, mimeType: string): ChunkPayload[] {
  const CHUNK_SIZE = 500; 
  const chunks: ChunkPayload[] = [];
  const totalChunks = Math.ceil(base64Data.length / CHUNK_SIZE);
  const transferId = Math.random().toString(36).substring(2, 8);

  for (let i = 0; i < totalChunks; i++) {
    const start = i * CHUNK_SIZE;
    const end = start + CHUNK_SIZE;
    const chunkData = base64Data.substring(start, end);
    
    chunks.push({
      i: i,
      t: totalChunks,
      d: chunkData,
      f: i === 0 ? fileName : '', // Only send filename in first chunk to save bandwidth
      m: i === 0 ? mimeType : '', 
      id: transferId
    });
  }

  return chunks;
}

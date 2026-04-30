import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

const AES_GCM_KEY_BYTES = 32;
const AES_GCM_IV_BYTES = 12;
const AES_GCM_TAG_BYTES = 16;
const SAFETY_CONTENT_VERSION = 1;

function keyFromBase64(key = process.env.FMS_SAFETY_ENCRYPTION_KEY): Buffer {
  if (!key) {
    throw new Error("FMS_SAFETY_ENCRYPTION_KEY is required.");
  }

  const decoded = Buffer.from(key, "base64");
  if (decoded.length !== AES_GCM_KEY_BYTES) {
    throw new Error("FMS_SAFETY_ENCRYPTION_KEY must be a 32-byte base64 key.");
  }

  return decoded;
}

function parseEncryptedBytes(encrypted: string | Uint8Array): Buffer {
  if (typeof encrypted !== "string") {
    return Buffer.from(encrypted);
  }

  const hex = encrypted.startsWith("\\x") ? encrypted.slice(2) : encrypted;
  return Buffer.from(hex, "hex");
}

export function encryptSafetyContent(plaintext: string, key?: string): string {
  const iv = randomBytes(AES_GCM_IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", keyFromBase64(key), iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  const packed = Buffer.concat([
    Buffer.from([SAFETY_CONTENT_VERSION]),
    iv,
    tag,
    ciphertext,
  ]);

  return `\\x${packed.toString("hex")}`;
}

export function decryptSafetyContent(
  encrypted: string | Uint8Array,
  key?: string,
): string {
  try {
    const packed = parseEncryptedBytes(encrypted);
    const version = packed.at(0);
    if (version !== SAFETY_CONTENT_VERSION) {
      throw new Error("Unsupported safety content encryption version.");
    }

    const ivStart = 1;
    const tagStart = ivStart + AES_GCM_IV_BYTES;
    const ciphertextStart = tagStart + AES_GCM_TAG_BYTES;
    const iv = packed.subarray(ivStart, tagStart);
    const tag = packed.subarray(tagStart, ciphertextStart);
    const ciphertext = packed.subarray(ciphertextStart);
    const decipher = createDecipheriv("aes-256-gcm", keyFromBase64(key), iv);
    decipher.setAuthTag(tag);

    return Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new Error("Unable to decrypt safety content.");
  }
}

export function hashSafetyContent(plaintext: string): string {
  return createHash("sha256").update(plaintext, "utf8").digest("hex");
}

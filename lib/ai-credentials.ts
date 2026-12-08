import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export const providers = ["openai", "google", "anthropic", "meta", "xai", "deepseek", "llama"] as const;
export type AIProvider = typeof providers[number];

function encryptionKey(): Buffer {
  const encoded = process.env.AI_CREDENTIAL_ENCRYPTION_KEY;
  if (!encoded) throw new Error("AI credential encryption is not configured");
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32 || key.toString("base64") !== encoded) throw new Error("Invalid AI credential encryption key");
  return key;
}

function context(ownerId: string, provider: AIProvider): Buffer {
  return Buffer.from(`ai-key:v1:${ownerId}:${provider}`, "utf8");
}

export function encryptCredential(ownerId: string, provider: AIProvider, plaintext: string): string {
  if (!plaintext || plaintext.length > 8192) throw new Error("Invalid AI credential");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAAD(context(ownerId, provider));
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64url")}:${cipher.getAuthTag().toString("base64url")}:${encrypted.toString("base64url")}`;
}

export function decryptCredential(ownerId: string, provider: AIProvider, sealed: string): string {
  const [version, ivText, tagText, bodyText, extra] = sealed.split(":");
  if (version !== "v1" || !ivText || !tagText || !bodyText || extra) throw new Error("Invalid AI credential envelope");
  const iv = Buffer.from(ivText, "base64url");
  const tag = Buffer.from(tagText, "base64url");
  if (iv.length !== 12 || tag.length !== 16) throw new Error("Invalid AI credential envelope");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAAD(context(ownerId, provider));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(Buffer.from(bodyText, "base64url")), decipher.final()]).toString("utf8");
}

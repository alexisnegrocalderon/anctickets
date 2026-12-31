import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt } from "node:crypto";

export const newToken = () => randomBytes(32).toString("base64url");
export const newCode = () => String(randomInt(0, 10 ** 8)).padStart(8, "0");
/** Para llaves largas al azar basta un hash simple: no se pueden adivinar. */
export const hash = (token: string) => createHash("sha256").update(token).digest("hex");
export const hmac = (key: string, text: string) => createHmac("sha256", key).update(text).digest("hex");
/** Llave de PIN de un negocio. La máquina la recibe para revisar el PIN sin internet; la base nunca la guarda. */
export const pinKey = (secret: string, businessId: string) => hmac(secret, `pin:${businessId}`);

/** Cifra lo que hay que poder volver a leer, como la llave de OpenFactura. En la base queda ilegible sin el secreto del servidor. */
const sealKey = (secret: string) => createHmac("sha256", secret).update("sello").digest();
export function seal(secret: string, text: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sealKey(secret), iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}
export function open(secret: string, sealed: string): string {
  const data = Buffer.from(sealed, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", sealKey(secret), data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString("utf8");
}

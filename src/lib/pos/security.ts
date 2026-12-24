import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";

export const newToken = () => randomBytes(32).toString("base64url");
export const newCode = () => String(randomInt(0, 10 ** 8)).padStart(8, "0");
/** Para llaves largas al azar basta un hash simple: no se pueden adivinar. */
export const hash = (token: string) => createHash("sha256").update(token).digest("hex");
export const hmac = (key: string, text: string) => createHmac("sha256", key).update(text).digest("hex");
/** Llave de PIN de un negocio. La máquina la recibe para revisar el PIN sin internet; la base nunca la guarda. */
export const pinKey = (secret: string, businessId: string) => hmac(secret, `pin:${businessId}`);

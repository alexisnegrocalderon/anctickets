import { Pool } from "pg";
import type { Query } from "./core";

/**
 * Conexión propia de la caja, con el usuario limitado `pos_server` (migración 0019). Sin POS_DATABASE_URL y POS_SECRET la caja
 * no existe: el menú no la muestra y sus direcciones responden 404.
 */
export const posEnabled = () => Boolean(process.env.POS_DATABASE_URL && process.env.POS_SECRET);

let pool: Pool | null = null;

export const posQuery: Query = async <T>(text: string, params: unknown[] = []) => {
  // El certificado de Supabase lo firma su propia autoridad: se entrega aparte para verificarlo igual.
  const ca = process.env.POS_DATABASE_CA;
  pool ??= new Pool({
    connectionString: process.env.POS_DATABASE_URL,
    ssl: ca ? { ca } : true,
    max: 3,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
  }).on("error", (error) => console.error("Conexión de la caja:", error.message));
  return (await pool.query(text, params)).rows as T[];
};

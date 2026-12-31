/** Piezas comunes del servidor de la caja. */

/** Un error que se le puede mostrar a la persona. */
export class Problem extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

/** Recibe (texto, parámetros) y devuelve filas. */
export type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;
export type Allow = (key: string, max: number, minutes: number) => Promise<void>;
export type Body = Record<string, unknown>;
export type Context = { request: Request; url: URL; ip: string; allow: Allow; body: Body };
export type Route = (ctx: Context) => Promise<Response>;

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });

const MAX_BODY = 512 * 1024;
/** Una foto ya achicada. Vercel corta en 4,5 MB. */
const MAX_PHOTO = 4 * 1024 * 1024;

async function readBody(request: Request, max: number): Promise<Body> {
  if (request.method === "GET") return {};
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new Problem(415, "Falta el contenido");
  const text = await request.text();
  if (text.length > max) throw new Problem(413, "Demasiados datos de una vez");
  try {
    const body: unknown = JSON.parse(text);
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Body;
  } catch {
    /* cae al error de abajo */
  }
  throw new Problem(400, "No se entendió la solicitud");
}

const pg = (error: unknown) => (error ?? {}) as { code?: string; name?: string; constraint?: string };
export const errorCode = (error: unknown) => pg(error).code;

/** Une las rutas en una sola función: responde siempre en JSON y nunca muestra detalles internos. */
export function createHandler(query: Query, routes: Record<string, Route>) {
  const allow: Allow = async (key, max, minutes) => {
    const [row] = await query<{ ok: boolean }>("select pos.allow_attempt($1, $2, make_interval(mins => $3)) ok", [key, max, minutes]);
    if (!row.ok) throw new Problem(429, "Demasiados intentos. Espera unos minutos y prueba de nuevo.");
  };
  return async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api\//, "");
    try {
      const route = routes[`${request.method} ${path}`];
      if (!route) throw new Problem(404, "No existe");
      const ip = request.headers.get("x-real-ip") ?? "local";
      return await route({ request, url, ip, allow, body: await readBody(request, path.endsWith("/menu/read") ? MAX_PHOTO : MAX_BODY) });
    } catch (error) {
      if (error instanceof Problem) return json({ error: error.code ?? "problem", message: error.message }, error.status);
      console.error(`${request.method} ${path}:`, pg(error).code ?? pg(error).name, pg(error).constraint ?? "");
      return json({ error: "server", message: "El servidor no pudo responder. Prueba de nuevo." }, 503);
    }
  };
}

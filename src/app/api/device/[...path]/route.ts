import { handlePos } from "@/lib/pos/server";

/** La app de la máquina: conectarse con un código, subir ventas y revisar retiros. */
export const POST = handlePos;
/** Leer una foto de la carta puede tardar. */
export const maxDuration = 120;

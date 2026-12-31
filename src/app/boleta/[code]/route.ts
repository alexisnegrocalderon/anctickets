import { noticePage, receiptPage, samplePage } from "@/lib/pos/receipt-page";
import { readReceipt } from "@/lib/pos/server";

const page = (html: string, status = 200) => new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" } });

/** La boleta que se abre con el QR de la máquina. El código es al azar: solo la ve quien lo tiene. */
export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (code === "ejemplo") return page(samplePage());
  try {
    const receipt = /^[\w-]{22}$/.test(code) ? await readReceipt(code) : null;
    return receipt ? page(receiptPage(receipt)) : page(noticePage("No encontramos esa boleta", "Revisa el enlace o pídela de nuevo en la caja."), 404);
  } catch (error) {
    console.error("No se pudo abrir la boleta:", error instanceof Error ? error.message : "");
    return page(noticePage("La boleta no está disponible ahora", "Prueba de nuevo en unos minutos."), 502);
  }
}

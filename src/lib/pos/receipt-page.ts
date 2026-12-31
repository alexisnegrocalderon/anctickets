import type { View } from "./receipts";

/** La boleta en el teléfono de quien compró. Una página chica y sin dependencias: se abre rápido con la señal de una fiesta. */

const safe = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`.replace("&#60;", "&lt;").replace("&#62;", "&gt;"));
const money = (n: number) => "$" + n.toString().replace(/\B(?=(\d{3})+$)/g, ".");

const shell = (title: string, body: string) => `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${safe(title)}</title>
<style>
:root{color-scheme:light dark;--fondo:light-dark(#e6e7e2,#1c1d1b);--tinta:light-dark(#20221f,#f1f2ee);--suave:light-dark(#5b5f58,#a9ada4)}
*{box-sizing:border-box}
body{margin:0;min-height:100svh;display:grid;align-content:center;justify-items:center;gap:20px;padding:24px 16px;font:17px/1.45 system-ui,sans-serif;background:var(--fondo);color:var(--tinta)}
h1{font-size:25px;line-height:1.2;margin:0}p{margin:0}
.papel{width:100%;max-width:400px;padding:28px 24px;background:#fff;color:#111;border-radius:6px;box-shadow:0 14px 34px -18px #0008;overflow-wrap:anywhere}
.papel h2{font-size:22px;margin:0}.papel small{display:block;font-size:14px;color:#555}
.emisor{font-size:20px;font-weight:700;margin-bottom:4px}
hr{border:0;height:9px;margin:20px 0;background:repeating-linear-gradient(-55deg,#111 0 5px,#0000 5px 11px)}
dl{margin:18px 0;padding:14px 0;border:solid #111;border-width:2px 0;display:grid;gap:8px}
dl div{display:flex;justify-content:space-between;gap:18px}dt{min-width:0}dd{margin:0;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}
.total{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:4px 16px;font-weight:700;margin-bottom:14px}.total b{font-size:34px;line-height:1.1;font-variant-numeric:tabular-nums}
.ejemplo{background:#111;color:#fff;border-radius:6px;padding:10px 14px;margin-bottom:18px;font-weight:700}
button{font:inherit;font-weight:700;min-height:52px;padding:0 28px;border:0;border-radius:18px;background:light-dark(#4f6b49,#95bd88);color:light-dark(#fff,#1c1d1b)}
.aviso{max-width:34ch;text-align:center;display:grid;gap:10px}.aviso p{color:var(--suave)}
@media print{body{background:#fff;padding:0;display:block}.papel{box-shadow:none;margin:auto}button{display:none}.papel *{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
</style></head><body>${body}</body></html>`;

export const noticePage = (title: string, text: string) => shell(title, `<div class="aviso"><h1>${safe(title)}</h1><p>${safe(text)}</p></div>`);

const row = (label: string, value: number) => `<div><dt>${safe(label)}</dt><dd>${money(value)}</dd></div>`;

export const receiptPage = (r: View) => shell(`Boleta ${r.folio}, ${r.name}`, `<main class="papel">
<p class="emisor">${safe(r.name)}</p><small>RUT ${safe(r.rut)}</small><small>${safe(r.activity)}</small><small>${safe(r.address)}</small>
<hr>${r.sample ? '<p class="ejemplo">Ejemplo, sin validez tributaria</p>' : ""}
<h2>Boleta electrónica</h2><p>N° ${r.folio}</p><small>${safe(r.date)}, ${safe(r.time)}</small>
<dl>${r.lines.map((l) => row(`${l.quantity} ${l.name}`, l.price * l.quantity)).join("")}${row("Neto", r.net)}${row("IVA 19%", r.tax)}</dl>
<p class="total">Total <b>${money(r.net + r.tax)}</b></p>
${r.tip > 0 ? `<small>Propina aparte: ${money(r.tip)}</small>` : ""}${r.sample ? "" : `<small>${r.resolution ? `Res. SII ${safe(r.resolution)}. ` : ""}Revísala en www.sii.cl</small>`}
</main><button type="button" onclick="print()">Guardar o imprimir</button>`);

/** La que abre el QR de una caja de demostración. */
export const samplePage = () => receiptPage({
  folio: 1001, rut: "11.111.111-1", name: "Productora Demo SpA", activity: "Bar y eventos", address: "Calle de ejemplo 123, Santiago", date: "01-01-2027", time: "23:41",
  net: 13_866, tax: 2_634, resolution: "", tip: 0, sample: true, lines: [{ name: "Piscola", price: 5_000, quantity: 2 }, { name: "Gin tonic", price: 6_500, quantity: 1 }],
});

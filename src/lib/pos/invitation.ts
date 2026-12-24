import { escapeHtml as esc } from "@/lib/html";
import { buildPalette, DEFAULT_ACCENT, LIGHT } from "@/lib/email/color";
import { BAND, button, emailShell, FONT, h1, para, row, tidoSeal } from "@/lib/email/layout";
import { safeSubject } from "@/lib/email/sanitize";
import { sendAncEmail } from "@/lib/email/send";
import type { RenderedEmail } from "@/lib/email/template";
import type { Invitation } from "./panel";

/** Avisa que ya se puede entrar al panel de la caja. El acceso no depende de este correo. */
export function renderInvitation({ to, from, business, can, link }: Invitation): RenderedEmail {
  const p = buildPalette(DEFAULT_ACCENT);
  const site = new URL(link).origin;
  const intro = `${from} te dio acceso a la caja de ${business}, ${can}.`;
  const how = `Entra con Google usando este mismo correo: ${to}. No necesitas otra clave.`;
  const rows = [
    `<tr><td class="em-pad" bgcolor="${BAND}" style="background:${BAND};padding:18px 28px;"><span style="font-family:${FONT};font-size:18px;font-weight:800;color:#ffffff;">TIDO</span></td></tr>`,
    row(`${h1(`La caja de ${esc(business)} te espera`)}${para(esc(intro), { size: 16, margin: "14px 0 0" })}${para(esc(how), { size: 16, margin: "12px 0 0" })}`, "24px 28px 20px"),
    row(button({ href: link, label: "Abrir la caja", p }), "0 28px 28px"),
  ].join("\n");
  return {
    senderName: "TIDO",
    replyTo: null,
    subject: safeSubject("Tienes acceso a la caja de ", business),
    html: emailShell({
      title: "Acceso a la caja",
      preheader: intro,
      palette: p,
      rows,
      footerHtml: `${tidoSeal(site)}Si no lo esperabas, ignora este correo.<br><a href="${esc(site)}" class="em-muted" style="color:${LIGHT.muted};text-decoration:underline;">${esc(site.replace(/^https?:\/\//, ""))}</a>`,
    }),
    text: `${intro}\n\n${how}\n\n${link}\n\nSi no lo esperabas, ignora este correo.`,
  };
}

export const sendInvitation = (mail: Invitation) => sendAncEmail(mail.to, renderInvitation(mail));

"use client";

import { useState } from "react";
import IdentityFields, { EMPTY_IDENTITY, inputClass, labelClass, type IdentityValues } from "@/components/identity-fields";
import { splitFullName } from "@/lib/guest-buyer";

/**
 * Datos de quien recibe la cortesía: el escáner mostrará su documento en la puerta
 * para compararlo con el carné, igual que en una compra. Viajan en campos ocultos
 * (nombre y apellido se escriben en una sola casilla y se mandan separados).
 */
export default function CourtesyFields() {
  const [identity, setIdentity] = useState<IdentityValues>(EMPTY_IDENTITY);
  const name = splitFullName(identity.fullName);
  return (
    <div className="flex flex-col gap-3">
      <IdentityFields idPrefix="courtesy" values={identity} errors={{}} onChange={setIdentity} />
      <input type="hidden" name="first_name" value={name?.firstName ?? identity.fullName.trim()} />
      <input type="hidden" name="last_name" value={name?.lastName ?? ""} />
      <input type="hidden" name="document_type" value={identity.documentType} />
      <input type="hidden" name="document" value={identity.document} />

      <div>
        <label htmlFor="courtesy-email" className={labelClass}>Correo (aquí le llega la entrada)</label>
        <input
          id="courtesy-email"
          name="email"
          type="email"
          required
          autoComplete="off"
          placeholder="invitado@correo.com"
          className={`mt-1.5 ${inputClass} border-white/15`}
        />
      </div>
    </div>
  );
}

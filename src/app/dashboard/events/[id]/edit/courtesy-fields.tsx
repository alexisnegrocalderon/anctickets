"use client";

import { useState } from "react";
import IdentityFields, { EMPTY_IDENTITY, inputClass, labelClass, type IdentityValues } from "@/components/identity-fields";

/**
 * Datos de quien recibe la cortesía: el escáner mostrará su documento en la puerta
 * para compararlo con el carné, igual que en una compra. Viajan en campos ocultos.
 */
export default function CourtesyFields() {
  const [identity, setIdentity] = useState<IdentityValues>(EMPTY_IDENTITY);
  return (
    <div className="flex flex-col gap-3">
      <IdentityFields idPrefix="courtesy" values={identity} errors={{}} onChange={setIdentity} />
      <input type="hidden" name="first_name" value={identity.firstName} />
      <input type="hidden" name="last_name" value={identity.lastName} />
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

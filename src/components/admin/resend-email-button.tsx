"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/dashboard/ui";
import { resendOrderEmailAsAdmin } from "@/app/admin/(panel)/actions";

/** Soporte: reenvía el correo de una orden aprobada. La acción vuelve a exigir admin en el servidor. */
export default function AdminResendEmailButton({ orderId }: { orderId: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  return (
    <div className="flex flex-col items-start gap-1.5">
      <Button
        variant="outline"
        className="px-3 py-1.5 text-xs"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await resendOrderEmailAsAdmin(orderId);
            setMessage({ ok: res.ok, text: res.message });
          })
        }
      >
        {pending ? "Enviando…" : "Reenviar correo"}
      </Button>
      {message ? (
        <p role="status" className={`text-xs ${message.ok ? "text-emerald-400" : "text-red-400"}`}>
          {message.text}
        </p>
      ) : null}
    </div>
  );
}

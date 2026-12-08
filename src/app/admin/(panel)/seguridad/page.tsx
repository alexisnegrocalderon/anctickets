import { requireAdmin } from "@/lib/admin";
import { Card } from "@/components/dashboard/ui";
import ClaveForm from "./clave-form";
import PasskeyManager from "./passkey-manager";

export default async function SeguridadPage() {
  await requireAdmin();
  return (
    <div>
      <h2 className="text-3xl leading-none">Seguridad</h2>
      <p className="mt-1.5 text-sm text-[var(--anc-muted-text)]">
        Ingreso único: entras en <span className="font-mono">/admin/ingreso</span> con tu clave y Face ID, sin pasar por el panel común.
      </p>

      <h3 className="mt-8 text-xl">1. Tu clave</h3>
      <Card className="mt-3">
        <ClaveForm />
      </Card>

      <h3 className="mt-8 text-xl">2. Face ID de este dispositivo</h3>
      <p className="mt-1 text-sm text-[var(--anc-muted-text)]">
        Hazlo desde el celular o el computador donde usarás Face ID. Puedes registrar más de uno (por ejemplo, un respaldo).
      </p>
      <Card className="mt-3">
        <PasskeyManager />
      </Card>
    </div>
  );
}

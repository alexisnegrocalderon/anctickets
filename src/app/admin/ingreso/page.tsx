import { redirect } from "next/navigation";

/** Link anterior del ingreso único: ahora vive en /ingreso. */
export default function IngresoViejo() {
  redirect("/ingreso");
}

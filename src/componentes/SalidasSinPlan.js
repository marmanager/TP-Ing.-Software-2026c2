"use client";

// Las salidas de Planes y del mes de prueba. Esas pantallas van sin la barra
// de navegación, y sin esto quien no pagó quedaba encerrado: no podía ni
// cerrar la sesión (auditoría de sesión). Guardia ya deja entrar sin
// suscripción a /negocios y /perfil (RUTAS_SIN_SUSCRIPCION).

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useIdioma } from "@/lib/useIdioma";
import Icono from "@/componentes/Icono";

const CLASE = "inline-flex min-h-12 items-center gap-2 rounded-campo px-3 font-bold text-azul hover:bg-azul-claro";

export default function SalidasSinPlan({ className = "" }) {
  const { t } = useIdioma();
  const router = useRouter();
  const { cerrarSesion } = useAuth();

  async function salir() {
    await cerrarSesion();
    router.replace("/iniciar-sesion");
  }

  return (
    <nav aria-label={t("planes.salidas.titulo")} className={`flex flex-wrap justify-center gap-x-2 gap-y-1 ${className}`}>
      <Link href="/negocios" className={CLASE}>
        <Icono nombre="tienda" className="size-5" />
        {t("planes.salidas.negocios")}
      </Link>
      <Link href="/perfil" className={CLASE}>
        <Icono nombre="persona" className="size-5" />
        {t("planes.salidas.perfil")}
      </Link>
      <button type="button" onClick={salir} className={`${CLASE} cursor-pointer`}>
        <Icono nombre="salir" className="size-5" />
        {t("cuenta.cerrarSesion")}
      </button>
    </nav>
  );
}

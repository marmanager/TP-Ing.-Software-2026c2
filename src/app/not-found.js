"use client";

// La pantalla de una dirección que no existe. Antes se veía la de Next.js,
// en inglés y sin forma de volver (auditoría, H9 y H3). Va dentro del marco
// de Guardia: con sesión aparece con la navegación; sin sesión, Guardia ya
// manda a la bienvenida.

import { useRouter } from "next/navigation";
import { useIdioma } from "@/lib/useIdioma";
import { useTitulo } from "@/lib/useTitulo";
import Icono from "@/componentes/Icono";
import { Boton, Tarjeta } from "@/componentes/ui";

export default function NoEncontrada() {
  const { t } = useIdioma();
  const router = useRouter();
  useTitulo(t("ui.noEncontrada.titulo"));

  return (
    // Con margen y ancho propios: en las direcciones públicas (/n/…, /turnos/…)
    // no hay marco de Guardia que se los dé.
    <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-6 px-4 py-10 sm:px-0">
      {/* Como Vacio, pero con el título como <h1>: es el título de la pantalla
          y se lee una sola vez. */}
      <Tarjeta className="w-full text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-superficie text-tinta-suave">
          <Icono nombre="buscar" />
        </div>
        <h1 className="mt-3 font-bold text-subtitulo">{t("ui.noEncontrada.titulo")}</h1>
        <p className="mt-1 text-tinta-media">{t("ui.noEncontrada.texto")}</p>
      </Tarjeta>
      <Boton variante="principal" icono="volver" onClick={() => router.push("/")}>
        {t("ui.noEncontrada.volver")}
      </Boton>
    </div>
  );
}

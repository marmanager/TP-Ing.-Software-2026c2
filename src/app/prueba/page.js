"use client";

// El mes de prueba: a dónde llega quien lo empieza desde Planes, y adonde
// puede volver para ver cuánto le queda. Va sin la barra de navegación, así
// que lleva sus propias salidas (SalidasSinPlan).
//
// Cuando terminó, es lo que ve al entrar quien no eligió plan. Antes era un
// título y un botón sueltos; ahora dice que lo cargado sigue ahí, cuánto
// cuesta seguir y qué otra cosa puede hacer (auditoría de sesión).

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTitulo } from "@/lib/useTitulo";
import { useIdioma } from "@/lib/useIdioma";
import { agruparPlanes, diasQueQuedan, monto } from "@/lib/suscripcion";
import { useSuscripcionCompartida } from "@/lib/useSuscripcion";
import { Boton, Cargando, Tarjeta, TituloPantalla } from "@/componentes/ui";
import Icono from "@/componentes/Icono";
import SalidasSinPlan from "@/componentes/SalidasSinPlan";

const fecha = (iso, locale) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "long" });

export default function Prueba() {
  const { locale, t } = useIdioma();
  useTitulo(t("cuenta.suscripcion.prueba"));
  const router = useRouter();
  const { cargando, datos, traerPlanes } = useSuscripcionCompartida();

  // El plan más barato, para decir "desde cuánto" sin mandar a otra pantalla
  // a averiguarlo. Si no llega, la tarjeta va sin el precio.
  const [desde, setDesde] = useState(null);
  useEffect(() => {
    let vivo = true;
    traerPlanes().then((r) => {
      if (vivo && r.ok) setDesde(agruparPlanes(r.datos?.precios)[0]?.mensual ?? null);
    });
    return () => { vivo = false; };
  }, [traerPlanes]);

  if (cargando) return <div className="mx-auto w-full max-w-hoja px-4 py-6 sm:px-6 sm:py-8"><Cargando /></div>;

  const hasta = datos?.prueba?.hasta;
  const dias = diasQueQuedan(hasta);
  const activa = datos?.motivo === "prueba";

  return (
    <div className="mx-auto w-full max-w-hoja px-4 py-6 sm:px-6 sm:py-8">
      {activa ? (
        <>
          <TituloPantalla apoyo={t("prueba.queda", { n: dias, fecha: fecha(hasta, locale) })}>
            {t("prueba.activo")}
          </TituloPantalla>
          <Tarjeta>
            <ul className="flex list-disc flex-col gap-2 pl-5">
              <li>{t("prueba.todo")}</li>
              <li>{t("prueba.sinTarjeta")}</li>
              <li>{t("prueba.alTerminar")}</li>
            </ul>
          </Tarjeta>
          <div className="mt-6 flex flex-wrap gap-3">
            <Boton variante="principal" onClick={() => router.push("/")} data-testid="ir-a-la-app">{t("planes.irALaApp")}</Boton>
            <Boton onClick={() => router.push("/planes")}>{t("prueba.elegirAhora")}</Boton>
          </div>
        </>
      ) : (
        <div className="mx-auto flex w-full max-w-xl flex-col items-center">
          <Tarjeta className="w-full text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-superficie text-tinta-suave">
              <Icono nombre="reloj" />
            </div>
            <h1 className="mt-3 font-bold text-subtitulo">
              {hasta ? t("planes.encabezado.termino") : t("prueba.noEmpezaste")}
            </h1>
            <p className="mt-2 text-tinta-media">
              {hasta ? t("prueba.termino", { fecha: fecha(hasta, locale) }) : t("prueba.empezar")}
            </p>
            {hasta && <p className="mt-4 font-bold">{t("prueba.guardado")}</p>}
            {monto(desde, "USD", locale) && (
              <p className="mt-4 rounded-campo bg-superficie px-4 py-3 text-tinta-media">
                {t("prueba.desde", { monto: monto(desde, "USD", locale) })}
              </p>
            )}
            <Boton variante="principal" icono="flecha" className="mt-6 w-full" onClick={() => router.push("/planes")}>
              {t("cuenta.suscripcion.verPlanes")}
            </Boton>
          </Tarjeta>
        </div>
      )}

      <SalidasSinPlan className="mt-8" />
    </div>
  );
}

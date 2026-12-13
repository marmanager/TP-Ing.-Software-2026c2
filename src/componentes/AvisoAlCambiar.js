"use client";

// La casilla de "avisarle al cliente", al pie del menú del estado del caso.
// Antes estaba suelta al lado del chip, con dos renglones de explicación
// abajo, y se veía como un control más del encabezado; ahora está donde se
// elige el estado nuevo, que es cuando sirve (auditoría del caso).
//
// Si el aviso va a salir sin el link de seguimiento, lo dice acá mismo y
// ofrece generarlo antes de elegir el estado.

import Link from "next/link";
import { useIdioma } from "@/lib/useIdioma";
import Icono from "@/componentes/Icono";
import { Boton } from "@/componentes/ui";

export default function AvisoAlCambiar({
  marcado, puede, porMail, destino, cliente, ocupado, alCambiar,
  sinLink, errorLink, generando, alGenerar,
}) {
  const { t } = useIdioma();
  const nombre = cliente?.nombre?.split(" ")[0] ?? t("casos.comun.elCliente");

  return (
    <div>
      <label className={`flex min-h-12 items-center gap-2 font-bold text-etiqueta ${puede ? "cursor-pointer" : "text-tinta-suave"}`}>
        <input
          type="checkbox"
          checked={marcado}
          disabled={!puede || ocupado}
          onChange={(e) => alCambiar(e.target.checked)}
          className="size-5 accent-azul"
        />
        <Icono nombre={porMail ? "sobre" : "whatsapp"} className={`size-5 ${porMail ? "text-azul" : "text-completo"}`} />
        <span>{t(porMail ? "casos.detalle.avisarlePorMail" : "casos.detalle.avisarlePorWhatsapp", { nombre })}</span>
      </label>

      {!puede && (
        <p className="text-apoyo text-tinta-media">
          {porMail ? t("casos.detalle.notificarFaltaMail") : t("casos.detalle.notificarFalta")}{" "}
          {cliente && (
            <Link href={`/clientes/${cliente.id}`} className="font-bold text-azul">
              {porMail ? t("casos.detalle.cargarElMail") : t("casos.detalle.corregirTelefono")}
            </Link>
          )}
        </p>
      )}
      {puede && porMail && destino && (
        <p className="truncate text-apoyo text-tinta-media" title={destino}>{destino}</p>
      )}

      {marcado && sinLink && (
        <div className="mt-2">
          <p className="text-apoyo text-tinta-media">{sinLink.frase}</p>
          {sinLink.consecuencia && <p className="mt-1 text-apoyo text-tinta-media">{sinLink.consecuencia}</p>}
          {errorLink && (
            <p role="alert" className="mt-1 flex items-start gap-2 text-apoyo font-bold text-rojo">
              <Icono nombre="alerta" className="mt-0.5 size-4 shrink-0" />
              <span>{errorLink}</span>
            </p>
          )}
          <Boton className="mt-2" icono="sobre" disabled={generando || ocupado} onClick={alGenerar}>
            {generando ? t("casos.detalle.generandoLink") : sinLink.boton}
          </Boton>
        </div>
      )}
    </div>
  );
}

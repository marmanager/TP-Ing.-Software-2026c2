"use client";

// Marco de las pantallas de entrada (crear cuenta, iniciar sesión, crear
// negocio): una sola columna centrada, sin la navegación del sistema.

import Link from "next/link";
import Icono from "./Icono";
import Aviso from "./Aviso";
import SelectorIdioma from "./SelectorIdioma";

export default function PantallaEntrada({ children }) {
  return (
    <div className="flex min-h-screen flex-col items-center px-4 py-10 sm:py-16">
      <div className="w-full max-w-[440px]">
        <div className="mb-8 flex items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-campo bg-azul text-white">
            <Icono nombre="tienda" />
          </span>
          <span className="font-titulo font-extrabold text-subtitulo leading-tight">
            MarManager
          </span>
        </div>

        <Aviso />
        {children}

        <div className="mt-10">
          <SelectorIdioma />
        </div>
      </div>
    </div>
  );
}

// El renglón de abajo de la tarjeta: "¿No tenés cuenta? Creá una". Centrado
// y siempre igual en todas las pantallas de entrada (auditoría de sesión).
export function OtraOpcion({ pregunta, href, children, ...props }) {
  return (
    <p className="mt-6 text-center text-tinta-media">
      {pregunta}{" "}
      <Link href={href} {...props} className="inline-flex min-h-12 items-center font-bold text-azul">
        {children}
      </Link>
    </p>
  );
}

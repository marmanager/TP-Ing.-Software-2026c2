"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const Reconocedor = () => typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
const sinCambios = () => () => {};

// Dictado con la Web Speech API del navegador (no está en Firefox). Va
// llamando a alDictar(base + lo escuchado hasta el momento); quien lo usa
// decide dónde ponerlo.
export function useDictado(locale, alDictar) {
  const voz = useRef(null);
  // En el servidor no hay dictado: así la hidratación coincide y el botón
  // aparece recién en el cliente.
  const hay = useSyncExternalStore(sinCambios, () => !!Reconocedor(), () => false);
  const [escuchando, setEscuchando] = useState(false);

  useEffect(() => () => voz.current?.abort(), []);

  const cortar = () => voz.current?.abort();

  function alternar(base = "") {
    if (escuchando) return voz.current?.stop();
    const r = new (Reconocedor())();
    r.lang = locale;
    r.interimResults = true;
    r.onresult = (e) => alDictar(base + Array.from(e.results, (x) => x[0].transcript).join(""));
    r.onend = r.onerror = () => setEscuchando(false);
    voz.current = r;
    setEscuchando(true);
    r.start();
  }

  return { hay, escuchando, alternar, cortar };
}

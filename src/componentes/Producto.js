"use client";

// Un producto del inventario: sus campos y su edición.
//
// Los campos son los mismos en los tres lugares donde se carga uno —el alta
// en "En stock", pedirlo en "En camino" y "Editar"—, porque lo pedido termina
// en el mismo estante que lo que ya había: al llegar se suma a uno igual por
// nombre, marca, modelo y cómo viene, y sin esos datos nunca coincidía.
//
// Lo que no es de pantalla (cuándo dos son el mismo, qué falta para guardar)
// está en lib/inventario.js, con sus pruebas.

import { useState } from "react";
import Link from "next/link";
import { useDatos } from "@/lib/datos";
import { useIdioma } from "@/lib/useIdioma";
import { conElementos } from "@/lib/conElementos";
import { ejemplosDe, vocabulario } from "@/lib/presets";
import { casoEnFrase } from "@/lib/nombres";
import {
  categoriaEnIdioma,
  categoriaExistente,
  categoriaParaGuardar,
  categoriasDisponibles,
  formDeProducto,
  igualAlEditar,
  limpiarProducto,
  faltaDelProducto,
  presentacion,
} from "@/lib/inventario";
import Icono from "./Icono";
import { Boton, Campo, ConIcono, Opcion } from "./ui";

export const PRODUCTO_VACIO = {
  nombre: "",
  marca: "",
  modelo: "",
  categoria: "",
  cantidad: "",
  minimo: "",
  unidad: "unidad",
  porCaja: "",
};

// ------------------------------------------------------------
// Los campos
// ------------------------------------------------------------
// `prefijo` hace únicos los id: puede haber un alta y una edición abiertas a
// la vez. La cantidad dice distinto según dónde ("Cuántos tenés", "Cuántos
// pedís", "Cuántos hay"), y el mínimo se esconde cuando lo cargado se va a
// sumar a uno que ya existe: ése conserva el suyo.
// `falta`: lo que devuelve faltaDelProducto, para marcar ese campo en rojo.
export function CamposDeProducto({ prefijo, form, cambiar, etiquetaCantidad, ayudaCantidad, conMinimo = true, falta = null }) {
  const { insumos, negocio, categorias: guardadas } = useDatos();
  const { idioma, t } = useIdioma();
  // Las categorías recién creadas con "+ Nueva" que todavía no usa ningún
  // producto. Se guardan de verdad cuando se guarda el producto que las usa.
  const [agregadas, setAgregadas] = useState([]);
  const [creando, setCreando] = useState(false);
  const [nueva, setNueva] = useState("");
  const [faltaCategoria, setFaltaCategoria] = useState(false);
  // Se guarda la clave y no el texto, así sigue al idioma si cambia.
  const [avisoCategoria, setAvisoCategoria] = useState(null);

  const { articulo } = vocabulario(negocio?.rubro, idioma);
  const enCaja = form.unidad === "caja";
  const categorias = categoriasDisponibles(negocio?.rubro, insumos, agregadas, guardadas, idioma);
  const id = (que) => `${prefijo}-${que}`;
  // Lo guardado como "Frenos" se elige como "Brakes" en inglés (lib/inventario.js).
  const categoriaElegida = form.categoria ? categoriaEnIdioma(form.categoria, negocio?.rubro, idioma) : "";

  function crearCategoria() {
    const texto = nueva.trim().replace(/\s+/g, " ");
    if (!texto) {
      setFaltaCategoria(true);
      return document.getElementById(id("categoria-nueva"))?.focus();
    }
    // "tornillos" al lado de "Tornillos" es la misma: se elige la que hay.
    const existente = categoriaExistente(texto, categorias, negocio?.rubro);
    if (existente) {
      cambiar({ categoria: categoriaParaGuardar(existente, negocio?.rubro) });
      setAvisoCategoria({ clave: "inventario.producto.yaEstabaElegida", vars: { categoria: existente } });
    } else {
      setAgregadas((a) => [...a, texto]);
      cambiar({ categoria: texto });
      setAvisoCategoria({ clave: "inventario.producto.creada", vars: { categoria: texto } });
    }
    setNueva("");
    setCreando(false);
  }

  return (
    <>
      <Campo
        id={id("nombre")}
        error={falta?.campo === "nombre" ? falta.frase : null}
        etiqueta={t("inventario.producto.queEs")}
        ayuda={t("inventario.producto.queEsAyuda", { ejemplo: ejemplosDe(negocio?.rubro, idioma).insumo })}
        value={form.nombre}
        onChange={(e) => cambiar({ nombre: e.target.value })}
        list={id("conocidos")}
        autoComplete="off"
      />
      {/* Lo que ya hay, para elegirlo en vez de escribirlo de otra manera. */}
      <datalist id={id("conocidos")}>
        {[...new Set(insumos.filter((i) => i.estado === "en_stock").map((i) => i.nombre))].map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      <div className="grid gap-x-4 @md:grid-cols-2">
        <Campo
          id={id("marca")}
          etiqueta={t("inventario.producto.marca")}
          ayuda={t("inventario.producto.opcional")}
          value={form.marca}
          onChange={(e) => cambiar({ marca: e.target.value })}
          autoComplete="off"
        />
        <Campo
          id={id("modelo")}
          etiqueta={t("inventario.producto.modelo")}
          ayuda={t("inventario.producto.opcional")}
          value={form.modelo}
          onChange={(e) => cambiar({ modelo: e.target.value })}
          autoComplete="off"
        />
      </div>

      {/* La categoría: las del rubro, las que ya usa el negocio, y "+ Nueva"
          al lado para la que no se nos ocurrió. Se crea ahí mismo. */}
      <div className="mb-6">
        <label htmlFor={creando ? id("categoria-nueva") : id("categoria")} className="block font-bold text-cuerpo">
          {t("inventario.producto.categoria")}
        </label>
        <p id={id("categoria-ayuda")} className="mt-1 text-etiqueta text-tinta-media">
          {t("inventario.producto.categoriaAyuda")}
        </p>

        {creando ? (
          // En celular una columna: el campo a todo el ancho y debajo los dos
          // botones. Con los tres en una fila (y el campo en flex-1) el campo
          // se achicaba hasta quedar de un par de letras. Desde sm vuelve la
          // fila: el campo se estira y los botones quedan a su lado.
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-start">
            <input
              id={id("categoria-nueva")}
              autoFocus
              value={nueva}
              onChange={(e) => {
                setNueva(e.target.value);
                setFaltaCategoria(false);
              }}
              aria-invalid={faltaCategoria ? "true" : undefined}
              onKeyDown={(e) => {
                if (e.key === "Enter") crearCategoria();
                if (e.key === "Escape") setCreando(false);
              }}
              placeholder={t("inventario.categorias.ejemplo")}
              className={`block min-h-12 w-full min-w-0 rounded-campo border-2 bg-tarjeta px-4 text-cuerpo sm:flex-1 ${faltaCategoria ? "border-rojo" : "border-azul"}`}
            />
            <div className="flex flex-col gap-2 sm:flex-row">
              <Boton
                icono="check"
                className="w-full sm:w-auto"
                onClick={crearCategoria}
              >
                {t("inventario.producto.agregar")}
              </Boton>
              <Boton variante="plano" icono="cruz" className="w-full sm:w-auto" onClick={() => setCreando(false)}>
                {t("inventario.producto.cancelar")}
              </Boton>
            </div>
          </div>
        ) : null}
        {creando && faltaCategoria && (
          <p className="mt-2 flex items-start gap-2 font-bold text-rojo">
            <Icono nombre="alerta" className="mt-0.5 size-5 shrink-0" />
            {t("inventario.error.categoria")}
          </p>
        )}
        {creando ? null : (
          <div className="mt-2 flex gap-2">
            <select
              id={id("categoria")}
              aria-describedby={id("categoria-ayuda")}
              value={categoriaElegida}
              onChange={(e) => {
                cambiar({ categoria: categoriaParaGuardar(e.target.value, negocio?.rubro) });
                setAvisoCategoria(null);
              }}
              className="block min-h-12 min-w-0 flex-1 rounded-campo border-2 border-borde-fuerte bg-tarjeta px-4 text-cuerpo"
            >
              <option value="">{t("inventario.sinCategoria")}</option>
              {/* La que ya tiene un producto que se edita aparece aunque ya no
                  la use nadie más. */}
              {[...new Set([...categorias, ...(categoriaElegida ? [categoriaElegida] : [])])].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <Boton
              icono="mas"
              className="shrink-0 px-4"
              onClick={() => {
                setAvisoCategoria(null);
                setCreando(true);
              }}
            >
              {t("inventario.producto.nueva")}
            </Boton>
          </div>
        )}
        {avisoCategoria && (
          <p className="mt-2 flex items-start gap-2 font-bold text-completo text-etiqueta">
            <Icono nombre="listo" className="mt-px size-5" />
            <span>{t(avisoCategoria.clave, { ...avisoCategoria.vars, articulo: articulo.el() })}</span>
          </p>
        )}
      </div>

      {/* Cómo viene. Una caja de cien tornillos se cuenta en cajas, que es
          como se cuenta en el estante; el total de tornillos sale solo. */}
      <div className="mb-6">
        <p className="font-bold text-cuerpo" id={id("viene")}>
          {t("inventario.producto.comoViene")}
        </p>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby={id("viene")}>
          {[
            ["unidad", t("inventario.comoViene.unidad")],
            ["caja", t("inventario.comoViene.caja")],
          ].map(([clave, palabra]) => (
            <Opcion key={clave} forma="pastilla" marcada={form.unidad === clave} onClick={() => cambiar({ unidad: clave })}>
              {palabra}
            </Opcion>
          ))}
        </div>
      </div>

      {enCaja && (
        <Campo
          id={id("por-caja")}
          error={falta?.campo === "por-caja" ? falta.frase : null}
          etiqueta={t("inventario.producto.porCaja")}
          type="number"
          min="1"
          inputMode="numeric"
          value={form.porCaja}
          onChange={(e) => cambiar({ porCaja: e.target.value })}
        />
      )}

      <div className="grid gap-x-4 @md:grid-cols-2">
        <Campo
          id={id("cantidad")}
          error={falta?.campo === "cantidad" ? falta.frase : null}
          etiqueta={etiquetaCantidad}
          ayuda={ayudaCantidad}
          type="number"
          min="0"
          inputMode="numeric"
          value={form.cantidad}
          onChange={(e) => cambiar({ cantidad: e.target.value })}
        />
        {conMinimo && (
          <Campo
            id={id("minimo")}
            etiqueta={t("inventario.producto.avisame")}
            ayuda={t(enCaja ? "inventario.producto.avisameCajas" : "inventario.producto.avisameUnidades")}
            type="number"
            min="0"
            inputMode="numeric"
            value={form.minimo}
            onChange={(e) => cambiar({ minimo: e.target.value })}
          />
        )}
      </div>
    </>
  );
}

// ------------------------------------------------------------
// Editar un producto
// ------------------------------------------------------------
// Se abre con el "Editar" de cada fila, en "En stock" y en "En camino". Es la
// única manera de cambiar la cantidad o borrar: el − y el + de la lista
// cambiaban el stock de un toque sin querer, y el tacho estaba a la vista.
//
// Si un producto del stock queda igual a otro, se avisa antes de guardar y
// el botón dice "Juntarlos": queda el que ya estaba, con su mínimo y su
// categoría, y se le suma la cantidad. Un pedido no se junta, y su caso se
// ve pero no se cambia: para otro caso, se borra y se pide de nuevo.
export function EdicionDeProducto({ insumo, alCerrar }) {
  const datos = useDatos();
  const { insumos, casos } = datos;
  const { t } = useIdioma();
  const [form, setForm] = useState(() => formDeProducto(insumo));
  const [guardando, setGuardando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const cambiar = (que) => setForm((f) => ({ ...f, ...que }));

  const pedido = insumo.estado === "pedido";
  const enCaja = form.unidad === "caja";
  const caso = pedido ? casos.find((c) => c.id === insumo.caso_id) : null;
  const igual = igualAlEditar(insumos, insumo, form);
  const nombre = insumo.nombre.toLowerCase();
  const falta = faltaDelProducto(form, { desdeUno: pedido }, t);
  const [intentado, setIntentado] = useState(false);

  async function guardar() {
    setIntentado(true);
    if (falta) return document.getElementById(`editar-${insumo.id}-${falta.campo}`)?.focus();
    if (guardando) return;
    setGuardando(true);
    const r = await datos.editarInsumo(insumo.id, form);
    setGuardando(false);
    // Si no se pudo, el aviso ya lo dio datos.js; queda abierto con lo escrito.
    if (!r) return;
    datos.avisarExito(
      r.borrado
        ? t("inventario.producto.juntos", {
            n: r.insumo.cantidad,
            presentacion: presentacion(r.insumo, r.insumo.cantidad, t),
            nombre: r.insumo.nombre,
          })
        : t("inventario.producto.cambiosGuardados", { nombre: r.insumo.nombre })
    );
    alCerrar();
  }

  function borrar() {
    datos.eliminarInsumo(insumo.id);
    alCerrar();
  }

  return (
    <div className="@container w-full rounded-tarjeta border border-borde bg-superficie p-4">
      {pedido && (
        <p className="mb-4 text-tinta-media">
          {caso
            ? conElementos(t("inventario.producto.esParaEl"), {
                enlace: (
                  <Link href={`/casos/${caso.id}`} className="font-bold text-azul">
                    {casoEnFrase(caso, t)}
                  </Link>
                ),
              })
            : t("inventario.producto.esParaReponer")}
        </p>
      )}

      <CamposDeProducto
        prefijo={`editar-${insumo.id}`}
        form={form}
        cambiar={cambiar}
        etiquetaCantidad={t(
          pedido
            ? enCaja ? "inventario.producto.cuantasCajasPedis" : "inventario.producto.cuantosPedis"
            : enCaja ? "inventario.producto.cuantasCajasHay" : "inventario.producto.cuantosHay"
        )}
        ayudaCantidad={t(pedido ? "inventario.producto.desdeUno" : "inventario.producto.despuesDeContar")}
        conMinimo={!igual}
        falta={intentado ? falta : null}
      />

      {igual && (
        <ConIcono icono="cajas" className="mb-6 gap-2 rounded-campo bg-azul-claro p-3 font-bold text-azul">
            {t("inventario.producto.yaHayOtro", {
              n: igual.cantidad,
              presentacion: presentacion(igual, igual.cantidad, t),
              total: igual.cantidad + limpiarProducto(form).cantidad,
            })}
          </ConIcono>
      )}

      {borrando ? (
        // Misma regla que arriba: en celular una columna (la pregunta y debajo
        // los dos botones a todo el ancho). Con la pregunta en flex-1 al lado
        // de los botones quedaba una columna angosta de una palabra por línea.
        <div className="flex flex-col gap-2 rounded-campo bg-tarjeta p-3 sm:flex-row sm:flex-wrap sm:items-center">
          <p className="sm:flex-1">
            {!pedido
              ? t("inventario.producto.borrarProducto", { nombre })
              : caso
                ? t("inventario.producto.borrarPedidoConCaso", { nombre, caso: casoEnFrase(caso, t) })
                : t("inventario.producto.borrarPedido", { nombre })}
          </p>
          <Boton variante="peligro" icono="tacho" className="w-full sm:w-auto" onClick={borrar}>
            {t("inventario.producto.siBorrar")}
          </Boton>
          <Boton variante="plano" className="w-full sm:w-auto" onClick={() => setBorrando(false)}>
            {t("inventario.producto.dejarlo")}
          </Boton>
        </div>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Boton variante="principal" icono="check" disabled={guardando} className="w-full sm:w-auto" onClick={guardar}>
            {guardando ? t("casos.comun.guardando") : t(igual ? "inventario.producto.juntarlos" : "inventario.producto.guardarCambios")}
          </Boton>
          <Boton variante="plano" className="w-full sm:w-auto" onClick={alCerrar}>
            {t("inventario.producto.cancelar")}
          </Boton>
          {/* Borrar va aparte, a la derecha, y pregunta antes. */}
          <Boton
            variante="peligro"
            icono="tacho"
            className="w-full sm:ml-auto sm:w-auto"
            disabled={guardando}
            onClick={() => setBorrando(true)}
          >
            {t("inventario.producto.borrar")}
          </Boton>
        </div>
      )}
    </div>
  );
}
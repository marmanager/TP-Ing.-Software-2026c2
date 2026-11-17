// Las respuestas de una escritura se mezclan con lo que ya está en pantalla.
// Si una lista vieja quedó repetida, actualizar una fila también tiene que
// sanearla: React no puede distinguir dos elementos con el mismo id.
export function unicosPorId(lista = []) {
  const vistos = new Set();
  return lista.filter((item) => {
    if (!item?.id || vistos.has(item.id)) return false;
    vistos.add(item.id);
    return true;
  });
}

// Un catálogo { clave: datos } con la clave también adentro de cada entrada,
// sin escribirla dos veces.
export const conClave = (tabla) =>
  Object.fromEntries(Object.entries(tabla).map(([clave, v]) => [clave, { clave, ...v }]));

export function reemplazarUnicoPorId(lista = [], item) {
  const unicos = unicosPorId(lista);
  if (!item?.id) return unicos;
  const estaba = unicos.some((actual) => actual.id === item.id);
  const resultado = unicos.map((actual) => (actual.id === item.id ? item : actual));
  return estaba ? resultado : [item, ...resultado];
}

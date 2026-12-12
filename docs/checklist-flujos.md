# Checklist de flujos para probar a mano

Cada flujo tiene un número (F1, F2…). Al probar, anotá al lado: **OK**, **Falla** (qué pasó)
o **Duda** (qué no se entendió). Con eso arreglamos uno por uno.

Probá cada flujo en **tres tamaños**: celular (≈375 px), tablet (≈768 px) y compu (≥1280 px).
En Chrome: F12 → ícono de celular (Ctrl+Shift+M) para cambiar el tamaño.

---

## A. Criterios generales (revisar en TODAS las pantallas)

### Diseño adaptable (responsive)
- [ ] No aparece barra de desplazamiento horizontal en celular (nada se sale de la pantalla).
- [ ] Textos largos (nombres de cliente, direcciones, mails) se cortan o bajan de línea sin romper la tarjeta.
- [ ] Tablas y listas se convierten en tarjetas o se pueden leer en celular sin hacer zoom.
- [ ] La navegación se puede abrir y cerrar en celular, y no tapa contenido.
- [ ] Ventanas emergentes (diálogos, paneles) caben en el celular y tienen un botón para cerrar visible.
- [ ] Al girar el celular (horizontal) la pantalla sigue usable.

### Fácil de usar para gente poco tecnológica
- [ ] Cada pantalla tiene un título claro que dice dónde estoy.
- [ ] Los botones dicen lo que hacen con verbo ("Guardar", "Entregar y cerrar"), no íconos solos.
- [ ] No hay palabras técnicas (token, ID, error 500, null, undefined, JSON).
- [ ] Siempre hay una forma clara de volver atrás.
- [ ] Antes de borrar o algo que no se deshace, la app pregunta y explica qué va a pasar.
- [ ] Después de cada acción aparece un mensaje de confirmación ("Listo, guardamos…").
- [ ] Si algo falla, el mensaje dice qué pasó y qué hacer, en castellano simple.
- [ ] Las pantallas vacías explican qué va ahí y cómo empezar (no quedan en blanco).
- [ ] Mientras carga se ve algo (esqueleto o "cargando"), no una pantalla vacía.

### Formularios
- [ ] Cada campo tiene su etiqueta visible (no sólo el texto gris dentro del campo).
- [ ] Los campos obligatorios se distinguen.
- [ ] El error aparece al lado del campo que está mal, no sólo arriba.
- [ ] En celular, el teclado que aparece corresponde (numérico para teléfono, @ para mail).
- [ ] Al mandar el formulario, el botón se bloquea para no mandarlo dos veces.
- [ ] Lo escrito no se pierde si hay un error.

### Accesibilidad y legibilidad
- [ ] El texto se lee bien (tamaño ≥ 16 px en celular, buen contraste con el fondo).
- [ ] Los botones son grandes para el dedo (≈44 × 44 px) y no están pegados entre sí.
- [ ] Se puede recorrer con la tecla Tab y se ve qué elemento está seleccionado.
- [ ] Los colores no son la única forma de mostrar algo (ej. el estado del caso también tiene texto/ícono).
- [ ] Modo claro y modo oscuro (Mi perfil → tema): todo se ve en los dos.
- [ ] Al agrandar el texto del navegador (Ctrl + +, hasta 200 %) no se pisa nada.

### Consistencia y errores técnicos
- [ ] Mismos colores, tipografías y estilos de botón en todas las pantallas (según la Cartilla de diseño).
- [ ] La consola del navegador (F12 → Console) no muestra errores en rojo.
- [ ] El título de la pestaña del navegador cambia según la pantalla.
- [ ] Recargar la página (F5) en cualquier pantalla no la rompe.
- [ ] Cambiar de idioma (castellano / inglés) no deja textos sin traducir ni claves raras como `casos.lista.titulo`.

### Mismo lenguaje en toda la página
- [ ] Siempre se trata de "vos" (voseo), nunca se mezcla con "tú" o "usted".
- [ ] La misma cosa se llama igual en todos lados: si es "caso" no aparece "orden" o "ticket"; si es "turno" no aparece "cita" o "reserva" (salvo que el rubro lo cambie, y entonces cambia en todas las pantallas).
- [ ] La misma acción usa el mismo verbo: "Guardar" (no "Grabar"/"Aceptar" en otra pantalla), "Cancelar", "Borrar" (no "Eliminar" en otro lado).
- [ ] El nombre en el menú coincide con el título de la pantalla a la que lleva.
- [ ] Mismo tono en confirmaciones ("Listo. …") y en errores (dicen qué pasó y qué hacer).
- [ ] Mayúsculas iguales: sólo la primera letra en títulos y botones ("Abrir un caso nuevo", no "Abrir Un Caso Nuevo").
- [ ] Fechas, horas, monedas y números con el mismo formato en todas las pantallas (ej. "12 de diciembre", "14:30", "$ 12.500").
- [ ] Sin faltas de ortografía ni tildes faltantes.

### Diseño visual
- [ ] Jerarquía clara: título → subtítulo → contenido; lo más importante se ve primero.
- [ ] Un solo botón principal (destacado) por pantalla o sección; los demás son secundarios.
- [ ] Los botones de borrar o peligrosos se ven distintos (rojo) y no están al lado del botón principal.
- [ ] Espaciados y márgenes parejos entre tarjetas, secciones y campos.
- [ ] Alineaciones prolijas (textos, botones y campos alineados entre sí).
- [ ] Los íconos significan lo mismo en todas las pantallas y van acompañados de texto.
- [ ] Mismos colores para lo mismo: cada estado del caso tiene siempre el mismo color e ícono.
- [ ] Nada de elementos pisados, cortados o desalineados; imágenes y logos sin deformarse.
- [ ] La pantalla no se ve recargada: lo secundario está escondido o más abajo.

---

## A2. Las 10 heurísticas de Nielsen (pasarlas por cada pantalla)

1. **Visibilidad del estado del sistema** — [ ] Siempre sé qué está pasando: cargando, guardando, guardado, en qué estado está el caso, en qué pantalla y en qué negocio estoy.
2. **Coincidencia con el mundo real** — [ ] Palabras del rubro y del día a día (taller, paciente, repuesto), no de informática. El orden de los pasos sigue cómo se trabaja en la realidad.
3. **Control y libertad** — [ ] Puedo cancelar, volver atrás o deshacer; los diálogos se cierran con "Cancelar", la X o la tecla Esc; no quedo atrapado en ninguna pantalla.
4. **Consistencia y estándares** — [ ] Mismo lenguaje, mismos botones y mismos lugares para lo mismo (ver arriba). Los links parecen links y los botones, botones.
5. **Prevención de errores** — [ ] La app no deja hacer cosas inválidas (fechas pasadas, horarios ocupados, cantidades negativas), pide confirmación antes de borrar y deshabilita lo que todavía no se puede usar, explicando por qué.
6. **Reconocer antes que recordar** — [ ] No tengo que acordarme de datos de otra pantalla: se muestran el nombre del cliente, el número del caso y el estado donde hacen falta; hay sugerencias y autocompletado.
7. **Flexibilidad y eficiencia** — [ ] Lo frecuente está a mano (abrir caso, buscar); hay buscador; quien sabe usarlo puede ir más rápido (Enter para mandar, accesos directos) sin complicar a quien no.
8. **Diseño estético y minimalista** — [ ] Cada pantalla muestra sólo lo necesario; no hay textos de más ni información repetida.
9. **Ayudar a reconocer y recuperarse de errores** — [ ] Los mensajes de error dicen en lenguaje simple qué pasó y cómo arreglarlo, al lado de donde pasó, sin códigos técnicos.
10. **Ayuda y documentación** — [ ] Hay textos de apoyo cortos donde algo puede no entenderse (ej. qué significa cada estado); Remi responde dudas de cómo usar la app.

Al anotar un problema, decí qué heurística rompe (ej. "F12 — H3: no puedo volver atrás después de cambiar el estado") y qué tan grave es: **0** no es problema, **1** estético, **2** menor, **3** importante, **4** impide usar la app.

---

## B. Acceso y cuenta

**F1. Crear cuenta** — `/crear-cuenta`
- [ ] Con mail y contraseña: valida mail mal escrito y contraseña corta.
- [ ] Con Google.
- [ ] Lleva a `/confirma-tu-mail` y el texto explica qué hacer y cómo reenviar el mail.

**F2. Iniciar sesión** — `/iniciar-sesion`
- [ ] Datos correctos → entra al Inicio (o a elegir negocio si tiene varios).
- [ ] Contraseña incorrecta → mensaje claro, sin borrar el mail.
- [ ] Con Google.
- [ ] Entrar a una pantalla privada sin sesión lleva al ingreso, y después de entrar vuelve a esa pantalla.

**F3. Olvidé mi contraseña** — `/recuperar-contrasena` → mail → `/nueva-contrasena`
- [ ] Pide el mail y confirma que se mandó.
- [ ] El link del mail abre la pantalla para poner una nueva.
- [ ] Link vencido → explica que venció y ofrece pedir otro.

**F4. Crear negocio** — `/crear-negocio`
- [ ] Elegir rubro (taller, medicina, service): los nombres de las pantallas cambian según el rubro.
- [ ] Al terminar llega a `/bienvenida` (módulos y Remi) y después al Inicio.

**F5. Varios negocios** — `/negocios`
- [ ] Lista los negocios, permite cambiar de uno a otro y crear uno nuevo.
- [ ] Al cambiar, los datos que se ven son los del negocio elegido.

**F6. Unirme a un equipo por link** — `/unirme/[codigo]`
- [ ] Sin cuenta: pide crearla y después lo suma al negocio.
- [ ] Con cuenta: lo suma directo.
- [ ] Link inválido o vencido: mensaje claro.

**F7. Mi perfil** — `/perfil`
- [ ] Cambiar nombre, contraseña, tema (claro/oscuro), idioma.
- [ ] Ver suscripción / plan.
- [ ] Borrar cuenta o salir de un negocio: pide confirmación y explica las consecuencias.
- [ ] Cerrar sesión.

**F8. Planes y prueba** — `/planes`, `/prueba`
- [ ] Se entiende qué incluye cada plan y cuánto cuesta.
- [ ] Empezar la prueba gratis → `/prueba` muestra cuántos días quedan.
- [ ] Prueba vencida: explica qué pasa y cómo elegir plan.

---

## C. Trabajo diario

**F9. Inicio** — `/`
- [ ] Resume lo pendiente del día y cada tarjeta lleva a donde dice.
- [ ] Se pueden acomodar/ocultar tarjetas y el cambio queda guardado.
- [ ] Cuenta nueva sin datos: muestra cómo empezar.

**F10. Lista de casos** — `/casos`
- [ ] Buscar por número, patente/identificador, problema o nombre de cliente.
- [ ] Filtrar por estado y ordenar ("Los más viejos primero").
- [ ] Búsqueda sin resultados → "No hay casos que coincidan" con sugerencia.
- [ ] "Mostrando X de N casos" es correcto.

**F11. Abrir un caso nuevo** — `/casos/nuevo`
- [ ] Elegir cliente existente o crear uno nuevo en el momento.
- [ ] Validaciones de teléfono y mail.
- [ ] Al guardar llega al caso nuevo y muestra confirmación.

**F12. Ciclo completo de un caso** — `/casos/[id]`
- [ ] Asignar responsable ("¿Quién lo toma?").
- [ ] Cambiar de estado: Nuevo → En proceso → Esperando → Revisión final → Completado. Cada estado muestra su explicación.
- [ ] "Qué falta" se actualiza según lo que se hizo.
- [ ] Cargar diagnóstico.
- [ ] Caso esperando un insumo → "Marcar que llegó".
- [ ] "Entregar y cerrar" → el caso queda cerrado y aparece en el historial.

**F13. Pasos / presupuesto** — `/casos/[id]/pasos`
- [ ] Agregar, editar, reordenar y borrar pasos con su precio; el total se calcula bien.
- [ ] "Mandarle los pasos al cliente" por WhatsApp o copiando el link.
- [ ] El mensaje de confirmación dice por qué canal salió.

**F14. Cliente aprueba el presupuesto** — link público `/seguimiento/[codigo]` (abrirlo en ventana de incógnito, sin sesión)
- [ ] Se entiende qué tiene que hacer el cliente.
- [ ] Aprobar / rechazar paso por paso; el negocio lo ve reflejado en el caso.
- [ ] Muestra cómo viene el trabajo y el pago pendiente.

**F15. Pendientes de aprobación** — `/aprobar`
- [ ] Lista lo que espera aprobación y lleva a cada caso.

**F16. Cobros** — dentro del caso
- [ ] "Pedir un pago por link o QR" (Mercado Pago vinculado en Mi negocio).
- [ ] Registrar un pago en efectivo/manual.
- [ ] Sin Mercado Pago vinculado: explica cómo vincularlo.

**F17. Compartir estado con el cliente / conversación**
- [ ] Mandar aviso de estado: el mensaje en pantalla dice el canal (WhatsApp / mail).
- [ ] Ver la conversación del cliente en el caso.
- [ ] `/respuestas`: plantillas de respuestas por WhatsApp (crear, editar, usar).

---

## D. Turnos y agenda

**F18. Agenda** — `/agenda` y `/agenda/calendario`
- [ ] Ver día / semana / mes.
- [ ] Dar de alta un turno (con cliente nuevo o existente).
- [ ] Mover un turno de horario, cancelarlo (pide confirmación).
- [ ] Turnos fuera del horario del negocio: avisa.
- [ ] Vincular y desvincular Google Calendar.

**F19. Turnos públicos** — `/turnos/[codigo]` (incógnito)
- [ ] El cliente elige día y hora disponibles y reserva.
- [ ] No deja reservar horarios ocupados o cerrados.
- [ ] El turno aparece en la agenda del negocio.

**F20. Link de un turno** — `/turno/[token]` (incógnito)
- [ ] El cliente ve su turno, lo confirma, mueve o cancela.
- [ ] Agregar al calendario (archivo `.ics` / `/calendario/[codigo]`).

**F21. Darse de baja de avisos** — `/baja/[token]`
- [ ] Explica qué deja de recibir y confirma la baja.

---

## E. Clientes, inventario e historial

**F22. Clientes** — `/clientes` y `/clientes/[id]`
- [ ] Buscar, crear, editar cliente.
- [ ] La ficha muestra todos sus casos y turnos y lleva a cada uno.
- [ ] Canal preferido del cliente (WhatsApp / mail) se respeta en los avisos.

**F23. Inventario** — `/inventario`, `/inventario/en-camino`, `/inventario/sedes`
- [ ] Agregar producto, cambiar stock, ver los que están por acabarse.
- [ ] Pedir un producto → aparece "en camino"; marcar que llegó destraba el caso que lo esperaba.
- [ ] Crear sede y mover stock entre sedes.

**F24. Historial** — `/historial`
- [ ] Filtrar por período y tipo; cada entrada lleva al caso.

**F25. Estadísticas** — `/dashboard`
- [ ] Cambiar período y pestaña (Resumen, Casos, Cobros, Inventario, Clientes).
- [ ] Los números coinciden con los datos reales.
- [ ] Gráficos legibles en celular.

---

## F. Configuración del negocio (dueño)

**F26. Mi negocio** — `/negocio`
- [ ] Editar datos (nombre, logo, rubro, contacto).
- [ ] Nombres e íconos de los estados ("Configurar nombres e íconos").
- [ ] Vincular Mercado Pago.
- [ ] Borrar el negocio: confirmación fuerte y explica qué se pierde.

**F27. Módulos** — `/negocio/modulos`
- [ ] Prender y apagar módulos; el menú cambia al instante.
- [ ] Entrar por URL a un módulo apagado muestra un aviso, no un error.

**F28. Horarios** — `/negocio/horarios`
- [ ] Cargar horarios por día, con cortes al mediodía; feriados/días cerrados.

**F29. Recordatorios** — `/negocio/recordatorios` y `/[tipo]`
- [ ] Prender/apagar cada recordatorio, cambiar anticipación y texto.
- [ ] La vista previa muestra cómo le llega al cliente.

**F30. Roles y equipo** — `/negocio/roles`, `/negocio/roles/[id]`, `/equipo`
- [ ] Crear rol, elegir permisos; editar y borrar.
- [ ] Compartir el link para sumar al equipo; cambiar el rol de alguien; sacar a alguien.
- [ ] Entrar con un usuario de rol limitado: no ve ni puede hacer lo que no tiene permitido (y el mensaje lo explica).

**F31. Landing del negocio** — `/negocio/landing` y la pública `/n/[codigo]`
- [ ] Editar secciones, colores, fuentes; la vista previa coincide con la pública.
- [ ] La página pública se ve bien en celular y los botones (turnos, WhatsApp) funcionan.

**F32. Copia de seguridad** — `/negocio/copia-de-seguridad`
- [ ] Descargar la copia; se entiende qué contiene.

---

## G. Herramientas extra

**F33. Remi (asistente)** — panel que se abre en cualquier pantalla (`/asistente` lo abre grande)
- [ ] Abrir, agrandar, achicar y cerrar el panel sin perder lo que estaba haciendo.
- [ ] Las sugerencias funcionan; las respuestas son entendibles.
- [ ] En celular no tapa los botones de la pantalla de abajo de forma que no se pueda cerrar.

**F34. Ecuaciones** — `/ecuaciones`
- [ ] Crear, editar, buscar, usar y borrar una fórmula.

**F35. Lienzo** — `/lienzo`
- [ ] Dibujar con lápiz, pincel, colores y formas; con el dedo en celular.
- [ ] Bajar como imagen.

**F36. Vista maestra** (selector / desplegable de varios negocios)
- [ ] Ver casos atrasados y stock bajo de todos los negocios juntos y saltar a cada uno.

**F37. Pantallas sueltas**
- [ ] Una dirección que no existe (ej. `/cualquiera`) muestra una página de "no encontrado" con forma de volver.
- [ ] `/equipo/invitaciones` redirige a `/equipo`.

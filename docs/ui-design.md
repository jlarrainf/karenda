# Dirección UI/UX De Karenda Web

Este documento es la fuente de verdad visual de Karenda Web. Tailwind, el CSS
global y los componentes base deben derivarse de estas decisiones. Si una nueva
interfaz necesita cambiar una decisión durable, primero se actualiza este
documento y luego el código.

## Dirección

Karenda es una herramienta de operación para estudiantes: debe sentirse como
abrir el cuaderno propio y saber de inmediato qué toca hoy. La interfaz
prioriza la lectura rápida de fechas, acciones y estados por sobre la
ornamentación.

La identidad nace del icono de la aplicación: un calendario de tapa verde
petróleo, páginas claras y casillas cuadradas de esquinas redondeadas.

- **Tapa y páginas.** La navegación de escritorio es la tapa oscura del
  cuaderno; todo el trabajo ocurre sobre páginas claras.
- **La casilla.** El cuadrado redondeado del icono es el elemento propio de
  Karenda. Marca el día de hoy, el día elegido, la casilla de completar, la
  ficha de cada asignatura y las celdas del historial. No se usa como adorno:
  donde hay una casilla, hay un día o algo que se puede marcar.
- **El número manda.** En Agenda, Hábitos y el acceso, el número del día es el
  elemento más grande y guía la lectura.
- **El color es de los datos.** La base es neutra y verde. Los colores vivos
  pertenecen a las asignaturas y grupos de la persona. Un único acento cálido,
  `now`, se reserva para la hora actual y lo que está ocurriendo.

El modo visual es claro. La aplicación evita tarjetas dentro de tarjetas,
encabezados repetidos, etiquetas en mayúsculas sobre los títulos y textos de
ayuda que expliquen lo evidente.

Principios de flujo que toda pantalla debe cumplir:

1. El contenido principal comienza en la primera pantalla visible; las ayudas y
   configuraciones no lo empujan hacia abajo.
2. Crear, editar y ver el detalle ocurre en una hoja lateral que conserva el
   lugar donde estaba la persona; en móvil sube desde abajo.
3. La acción frecuente está a un toque; las ocasionales viven en un menú `⋯`.
4. Cada dato se dice una vez. Un estado que se ve por defecto (`Pendiente`) no
   se repite en cada fila; se destaca lo que cambia (`Completado`, `Vencida`).

Esta dirección aplica el modo **Operate** y el flujo de Impeccable: definir la
tarea y sus estados antes de elegir la forma, construir con un vocabulario
reutilizable, y revisar cada superficie con `critique`, `audit` y `polish` antes
de considerarla terminada.

### Pantalla De Bloqueo De Lectura En KOReader

La función se distribuye en dos plugins independientes. `karenda.koplugin`
gestiona calendario, notas, sincronización y navbar; si está instalado, publica
el contexto visible (`calendar`, `note` o `none`) mediante un puente opcional.
`karenda-screensaver.koplugin` gestiona el salvapantallas, la configuración, la
vista previa y las estadísticas locales del libro. El segundo no cargará ningún
módulo del primero: instalado por sí solo mostrará la portada y los datos de un
libro abierto, y fuera de un libro delegará en KOReader o en un patch externo.

La composición de lectura seguirá una dirección *cover-first*: la portada será
el foco visual y la información formará una única ficha editorial compacta, no
una colección de post-it. La ficha tendrá identidad del libro, capítulo y una
sola fila de progreso con barra y porcentaje adyacente. Las estadísticas
seleccionadas aparecerán debajo como filas tipográficas alineadas, separadas
por espacio o divisores sutiles, sin tarjetas repetidas ni cajas independientes.
El orden de esas estadísticas será configurable y se conservará entre sesiones.

#### Ajuste De Composición Compacta

La fila del progreso no mostrará una etiqueta adicional: la barra y el
porcentaje adyacente serán una única señal visual, evitando saltos de línea y
reservando más espacio para la portada. La ficha minimalista usará un ancho
ligeramente menor y más margen interno para que conserve aire sin competir con
la portada.

Las métricas se presentarán como una lista tipográfica de dos columnas: nombre
breve a la izquierda y valor destacado alineado a la derecha. Las páginas y el
tiempo restantes podrán agruparse opcionalmente en dos líneas semánticas,
`Capítulo: páginas / tiempo` y `Libro completo: páginas / tiempo`; al
desactivarlo, seguirán disponibles como datos independientes. La agrupación no
eliminará la selección ni el orden configurables: solo compactará los pares
cuando ambos datos estén visibles y disponibles.
Los valores de páginas usarán la abreviatura sensible al número `pág.` o
`págs.`, para mantener el resumen en una sola línea sin perder claridad.

El diseño usará únicamente blanco, negro y gris claro, con widgets nativos,
contraste alto, márgenes seguros y sin sombras ni transparencias que dependan
de una pantalla a color. En una pantalla e-ink física, antes de mostrar la
composición se limpiará el framebuffer y se hará un refresco completo de toda
la pantalla, para que la página del libro no quede visible debajo de la portada.
Esta limpieza no se aplicará a la ruta `Leave screen as-is`.

La configuración permitirá activar o desactivar cada dato opcional de forma
independiente: título, autor, capítulo, progreso del capítulo, página, páginas
restantes del capítulo y del libro, tiempo total de lectura, tiempo restante del
capítulo y del libro, lectura del día, días de lectura, páginas leídas y ritmo
medio por página. La lectura del día se mostrará agrupada como páginas leídas /
tiempo leído y usará el día local de KOReader.
La barra y el porcentaje del progreso del libro son estructurales y conservarán
su jerarquía fija; las estadísticas
podrán mostrarse, ocultarse y reordenarse con acciones explícitas `Subir`,
`Bajar`, `Mover al inicio` y `Mover al final`. La pantalla se recalculará sin
dejar espacios vacíos cuando se oculte un dato o no exista una estimación.

La política de bloqueo será configurable. Por defecto, calendario y notas
conservarán su frame mediante `Leave screen as-is`; una opción alternativa hará
que la portada del libro gane prioridad siempre que exista un documento activo.
Fuera de un libro, la persona podrá delegar en KOReader o dejar la pantalla
intacta. Si no hay un documento activo, el plugin no inventará estadísticas ni
una portada reciente.

La vista previa será una superficie temporal separada del salvapantallas real.
Mostrará una indicación visible para cerrarla y responderá a toque y tecla; al
cerrarse restaurará la pantalla y el estado de KOReader sin ejecutar la limpieza
del salvapantallas de bloqueo.

La activación se expone en `Settings > Sleep screen > Wallpaper` como
`Pantalla de bloqueo de lectura`. Al estar desactivada, el salvapantallas nativo
y cualquier patch externo conservan su comportamiento original.

## Tokens De Tailwind

### Color

Los nombres son semánticos para que los componentes no dependan de valores
hexadecimales concretos.

| Token | Valor | Uso |
| --- | --- | --- |
| `canvas` | `#F1F5F3` | Fondo general de la aplicación |
| `surface` | `#FFFFFF` | Páginas, paneles, hojas y campos |
| `surface-subtle` | `#ECF1EF` | Selectores, fondos auxiliares y hover suave |
| `surface-strong` | `#E0E8E4` | Hover de controles silenciosos y pistas de progreso |
| `cover` | `#1D3E39` | Tapa: barra lateral de escritorio y panel de acceso |
| `cover-ink` | `#E3EEEA` | Texto sobre la tapa |
| `cover-muted` | `#A3BDB6` | Texto secundario sobre la tapa |
| `ink` | `#14231F` | Títulos y texto de alta prioridad |
| `ink-muted` | `#54635D` | Texto secundario, ayuda y metadatos |
| `ink-subtle` | `#6A7872` | Texto auxiliar; nunca para información esencial |
| `border` | `#DAE2DE` | Bordes y divisores por defecto |
| `border-strong` | `#B8C7C0` | Bordes de controles y casillas sin marcar |
| `brand` | `#2F625A` | Acción primaria, selección y hoy |
| `brand-strong` | `#234B45` | Hover y pressed de la acción primaria |
| `brand-soft` | `#DFEEE9` | Fondo de selección, información y foco suave |
| `now` | `#C2431F` | Hora actual y evento en curso; ningún otro uso |
| `focus` | `#16766A` | Anillo de foco visible |
| `danger` / `danger-soft` | `#A63F3F` / `#F8E8E6` | Eliminación, errores y vencimientos |
| `success` / `success-soft` | `#28704E` / `#E5F1E8` | Confirmaciones y estado completado |
| `warning` / `warning-soft` | `#8A5A20` / `#FAF0DC` | Advertencias que requieren atención |

El texto cumple contraste AA sobre su fondo previsto, incluido `ink-subtle`
sobre `surface`. `danger`, `success`, `warning` y `now` siempre se acompañan de
texto o un icono accesible.

Los eventos académicos reciben el `color` de su asignatura y los personales el
de su grupo o un tono neutro. En el calendario ese color se usa como fondo tenue
(mezclado con `surface`) y como marca sólida pequeña; el texto del evento es
siempre `ink`. Así cualquier color elegido por la persona conserva la lectura.

### Tipografía

Se usa una sola familia, **Rubik** variable, servida desde la propia
aplicación (web y APK). Sus esquinas suavizadas repiten la geometría del icono y
sus números se distinguen bien a 12 px. El respaldo es
`"Segoe UI", ui-sans-serif, system-ui, sans-serif`.

| Rol | Tamaño | Peso | Uso |
| --- | --- | --- | --- |
| Número de día | `2.25rem` | 500 | Agenda, acceso y selección de día |
| Título de página | `1.625rem` | 600 | Un solo `h1` por pantalla |
| Título de hoja o panel | `1.125rem`–`1.25rem` | 600 | Formularios, detalle y paneles |
| Texto y controles | `0.875rem`–`0.9375rem` | 400–500 | Contenido, campos y navegación |
| Metadatos | `0.75rem`–`0.8125rem` | 400–500 | Horas, relaciones y ayuda |

Las etiquetas se escriben en minúscula normal, no en mayúsculas espaciadas. Las
fechas respetan el español: `miércoles 18 de noviembre`, sin mayúsculas en días
ni meses; solo se eleva la primera letra cuando la fecha inicia un título. Los
números en columnas usan cifras tabulares.

### Espaciado, Bordes Y Elevación

- La escala de trabajo es `4`, `8`, `12`, `16`, `24`, `32` y `48px`.
- Los controles táctiles tienen una altura mínima de `44px`.
- Radios: casilla `7px`, control `10px`, panel `16px`.
- La profundidad se obtiene con superficie y borde de `1px`; no hay tarjetas
  anidadas. Solo hojas, menús y avisos flotantes usan sombra.

## Estructura Del Layout

### Escritorio

Desde `lg` (`1024px`) la aplicación usa dos regiones:

- Una barra lateral `cover` de `240px`, fija a la altura de la ventana, con la
  marca, las tres áreas principales (`Calendario`, `Hábitos`, `Notas`) y dos
  grupos secundarios: `Organización` (Asignaturas, Grupos personales) y
  `Conexiones` (Asistentes, Dispositivos, Canvas). La cuenta y `Cerrar sesión`
  quedan siempre visibles al pie.
- El área de trabajo sobre `canvas`, con gutters de `32px` y ancho máximo de
  `1440px`. No hay una segunda barra superior: el `h1` de cada pantalla es el
  único título y comparte fila con sus acciones.

La ruta activa se distingue por fondo, texto y `aria-current`, no solo por
color. Cambiar entre las tres áreas principales requiere un solo clic.

### Móvil Y Tablet

Por debajo de `lg` la navegación pasa a una barra inferior fija, al alcance del
pulgar, con `Calendario`, `Hábitos`, `Notas` y `Más`:

- La barra respeta el área segura inferior y ningún contenido queda oculto
  detrás de ella.
- `Más` abre una hoja inferior con Organización, Conexiones y la cuenta. Las
  tres áreas principales nunca dependen de abrirla.
- No hay encabezado superior fijo: la pantalla comienza con su título y
  acciones. La franja de la barra de estado conserva un fondo sólido.
- Las hojas se cierran con Escape, con su botón y al elegir un destino. El foco
  queda dentro mientras están abiertas y vuelve al control que las abrió.
- El contenido no se desplaza horizontalmente desde `320px`.

### Hojas

La hoja es el contenedor único para crear, editar, filtrar y ver detalles.

- En escritorio entra por la derecha, ocupa toda la altura y mide `30rem`; en
  móvil sube desde abajo hasta un máximo de `92%` de la altura.
- Su encabezado muestra el título y `Cerrar`; las acciones de un formulario
  quedan fijas al pie para no obligar a desplazarse.
- Un formulario no se cierra al tocar fuera, para no perder lo escrito; un
  detalle sí.
- Se implementa con `<dialog>` nativo, por lo que el resto de la página queda
  inerte y Escape o el gesto Atrás la cierran primero.

### Android Empaquetado Con Capacitor

La primera aplicación Android reutilizará la interfaz React compilada dentro de
un runtime de Capacitor. El APK no abrirá la web publicada como una página
remota: cargará los assets incluidos en el paquete y usará el backend de Karenda como
fuente de datos.

- El APK usa el mismo layout móvil: barra inferior con las tres áreas
  principales y `Más`, y hojas para crear, editar y ver detalles.
- La aplicación respetará las barras de estado y navegación mediante el área
  segura inferior y superior. Se usará la variable corregida que inyecta
  Capacitor (`--safe-area-inset-*`) con `env(safe-area-inset-*)` como respaldo,
  porque algunas versiones de WebView reportan cero en el valor estándar.
  Ningún contenido esencial quedará debajo de un recorte, teclado o barra del
  sistema.
- No hay encabezado que se desplace ni se oculte: el título forma parte del
  contenido. La zona de la barra de estado conserva siempre un fondo sólido del
  lienzo para que el contenido no se vea detrás de la hora ni de los iconos del
  sistema.
- El botón Atrás cerrará primero una confirmación, menú u hoja abierta;
  después volverá a la ruta anterior. No se duplicarán controles nativos y web
  para la misma acción.
- Mientras no exista conexión se mostrará un aviso persistente y discreto en
  español. La versión inicial no presentará datos como actualizados ni
  permitirá confirmar una escritura que no haya sido aceptada por InsForge.
- Los enlaces que salgan de Karenda se abrirán en el navegador del sistema. El
  WebView no permitirá navegación arbitraria a otros sitios.
- La sesión podrá restaurarse en el dispositivo solo mediante el plugin de
  almacenamiento seguro del sistema; `localStorage`, `sessionStorage` y
  Preferences no cifradas no se usarán para refresh tokens nativos.
- Las notificaciones, widgets y accesos rápidos son superficies futuras. Cada
  una requerirá una decisión documentada y una prueba de permisos antes de
  incorporarse.
- Canvas conserva la misma ruta local `/canvas` dentro del APK y no se duplica
  con una pantalla nativa. En móvil, la conexión, el mapeo de cursos y la
  bandeja de revisión se apilan; cada acción mantiene un objetivo táctil de
  44 px. El calendario conserva `Sincronizar Canvas` como acción secundaria y
  refresca sus eventos al finalizar.
- Las tarjetas Canvas mantienen visibles el nombre y color de la asignatura,
  la categoría canónica, la abreviación y el intervalo propuesto. La revisión
  sigue siendo explícita en Android: no se crean ni actualizan eventos sin una
  decisión confirmada.

### Jerarquía De Acceso

- `Calendario` es la entrada principal para revisar fechas, crear eventos y
  consultar la Agenda.
- `Hábitos` es la entrada principal para registrar el día, revisar el historial,
  consultar estadísticas y gestionar tareas recurrentes.
- `Notas` es la entrada principal para leer y administrar apuntes Markdown.
- `Asignaturas` y `Grupos personales` organizan el calendario.
- `Asistentes`, `Dispositivos` y `Canvas` son conexiones y no compiten con las
  tareas centrales. `Asistentes` reúne las conexiones MCP, como Claude; el
  nombre técnico aparece en la descripción de la pantalla.
- La posición y el tamaño del bloque comunican la prioridad, no solo el color.

## Componentes Base

### Botones

- **Primario:** fondo `brand`, texto `surface`. Uno por pantalla u hoja.
- **Secundario:** fondo `surface`, borde `border-strong`, texto `ink`.
- **Silencioso:** sin relleno, texto `ink-muted`.
- **Destructivo:** `danger`; siempre requiere confirmación.
- **De icono:** casilla de `44px` con nombre accesible y texto emergente. Solo
  para acciones conocidas: anterior, siguiente, cerrar, filtros y `⋯`.
- Todos tienen estado hover, focus-visible, active, disabled y loading.
- Las etiquetas nombran la acción concreta, por ejemplo `Guardar asignatura`,
  `Crear evento` o `Cerrar sesión`.

### Casilla

- Cuadrado redondeado de `24px` visible dentro de un área táctil de `44px`. Sin
  marcar muestra borde `border-strong`; marcada usa el color del dato o `brand`
  con un visto.
- Es un botón con nombre que dice qué ocurrirá, por ejemplo `Marcar Control 2
  como completado`, y `aria-pressed`.

### Selector Segmentado

- Agrupa de dos a cuatro opciones excluyentes en una sola pista
  `surface-subtle`; la opción activa es una pieza `surface` con texto `ink` y
  `aria-pressed` o `aria-current`. Reemplaza las filas de botones grandes para
  vistas, periodos y tipo de evento.

### Menú De Acciones

- El botón `⋯` abre un menú con las acciones ocasionales de una fila. Se recorre
  con flechas, se cierra con Escape o al tocar fuera y devuelve el foco. La
  acción destructiva va al final y en `danger`.

### Avisos

- Un aviso en línea usa el tono (`danger`, `success`, `warning`, `info`), texto
  en español y `aria-live`. Si hay una acción posible, la ofrece al lado.

### Inputs

- Altura mínima de `44px`, fondo `surface`, borde `border-strong` y radio de
  control. En móvil el texto mide `16px` para que el teléfono no acerque la
  pantalla al enfocar.
- Cada campo tiene una etiqueta visible, `name`, `autocomplete` apropiado y
  texto de ayuda solo cuando la decisión no es obvia.
- Focus-visible cambia el borde a `focus` y muestra anillo.
- Los errores aparecen junto al campo, en español, y se anuncian.
- El color se elige entre muestras preparadas, legibles y distintas entre sí, o
  con un color personalizado. Nunca se muestra el código hexadecimal como dato.

### Autenticación Y Verificación

- En escritorio la tapa muestra la fecha real de hoy con el número del día como
  protagonista: es la misma página que la persona verá al entrar. En móvil esa
  fecha se reduce a una línea junto a la marca.
- El formulario va directo sobre la página, sin una tarjeta adicional, con una
  acción primaria.
- El enlace para crear una cuenta solo se ofrece cuando el registro está abierto
  (`VITE_SIGNUP_ENABLED=true`). Con el registro cerrado, `/register` lo explica
  y conduce al inicio de sesión.
- Si el backend exige verificación, el estado posterior al registro muestra el
  correo destino, un campo de código de seis dígitos y `Verificar correo`.
- La cuenta no se presenta como activa hasta recibir una respuesta válida.

### Listas Y Paneles

- Un panel agrupa contenido relacionado, no cada elemento individual: usa
  `surface`, borde `border` y radio de panel.
- Las filas se separan con divisores; la jerarquía se expresa con espacio y
  tamaño, no con cajas dentro de cajas.
- Las listas vacías enseñan la siguiente acción.
- La carga usa esqueletos con la forma del contenido; nunca una pantalla vacía.

### Calendario

- La cabecera tiene dos filas. La primera responde dónde estoy: el periodo como
  título (`Noviembre 2026`), anterior, siguiente y `Hoy`, y a la derecha
  `Nuevo evento` y `Agregar con IA`. La segunda responde qué veo: el selector
  `Mes`/`Semana`/`Día`/`Agenda`, la búsqueda y `Filtros`.
- En móvil el periodo, los filtros y la creación comparten la primera fila, y la
  segunda contiene `Hoy` y el selector; la búsqueda vive dentro de `Filtros`.
- En escritorio el calendario ocupa el alto restante de la ventana, de modo que
  el mes completo se ve sin desplazar la página. Semana y Día desplazan solo su
  cuadrícula y se abren a las 7:00, con una línea `now` en la hora actual.
- Tocar un día libre abre el formulario con esa fecha; en Semana y Día también
  con la hora, y arrastrar propone inicio y término. El número del día lleva a
  la vista Día.
- Cada evento muestra hora y título. El estado completado usa visto, texto
  tachado y tono atenuado. El texto `Pendiente` o `Completado` forma parte del
  nombre accesible y del texto emergente; en las celdas no se escribe para
  dejar espacio al título. Agenda y el detalle sí lo muestran.
- Los hábitos y tareas recurrentes se ven más discretos que los eventos: solo
  contorno, siempre después de ellos y con su origen en el nombre accesible. Al
  filtrar por tipo, asignatura, grupo o estado se ocultan, porque no pertenecen
  a esas categorías; la búsqueda de texto sí los considera.
- En móvil la vista Mes muestra una marca de color por evento, no texto cortado.
  El día elegido se resalta con la casilla y sus eventos se listan debajo.
- `Sincronizar Canvas` aparece como acción secundaria solo con una conexión
  utilizable y anuncia su resultado.

### Formularios De Eventos

- El formulario se abre en una hoja. El orden sigue cómo se piensa un
  compromiso: tipo, título, asignatura o grupo, cuándo, dónde y detalles.
- El tipo es un selector segmentado `Académico`/`Personal`; cambiarlo conserva
  lo escrito. Si no hay asignaturas, se parte en `Personal`.
- La cabecera ofrece una única acción `Nuevo evento`. La fecha llega propuesta:
  la del día tocado o la de hoy.
- `Todo el día` es un interruptor y oculta las horas. Inicio y término se
  alinean en filas de fecha y hora. Si se indica hora de término sin fecha, se
  usa la fecha de inicio.
- `Más opciones` reúne lo ocasional: tipo de actividad, entrega atrasada y
  estado. Se abre sola al editar un evento que ya usa alguna de ellas o cuando
  contiene un error.
- Solo en eventos académicos se ofrece `Permitir entrega atrasada`. Al
  activarlo aparecen `Días corridos de atraso` (obligatorio, entero positivo) y
  `Condición o descuento por atraso` (opcional). En eventos personales estos
  valores no se muestran y se guardan como nulos.
- La etiqueta de cada campo es visible y los errores se muestran junto al campo
  que puede corregirse; el primero recibe el foco.
- La acción primaria usa `Guardar evento` y la secundaria `Cancelar`, fijas al
  pie de la hoja.

### Creación Asistida Con IA

- `Agregar con IA` abre una hoja con el mismo lugar y tamaño que el formulario
  manual.
- El panel ofrece un control persistente `Rápida`/`Guiada`. Rápida queda activa
  por defecto; Guiada muestra una sola pregunta de relación por pantalla con
  progreso `Pregunta N de M`, opciones de catálogo, propuesta de creación y
  `Otro` con campo de texto.
- Las preguntas guiadas tienen semántica de diálogo accesible, botones táctiles,
  foco visible y una acción clara para avanzar o cancelar. Las respuestas no se
  muestran como conversación abierta.
- Cuando la IA no identifica una asignatura o grupo, el borrador muestra el
  nombre sugerido y permite elegir un registro existente, cambiarlo mediante
  `Otro` o confirmar la creación durante el guardado.
- El contrato de preguntas no dependerá de componentes web: cada opción tendrá
  identificador estable y etiqueta en español, y las respuestas conservarán
  `question_id`, `option_id`, `other_text` y `no_preference` para Android.
- El panel comienza con un `textarea` etiquetado `Describe tus eventos`, un
  ejemplo y la nota `La descripción se procesa de forma temporal para preparar
  borradores; revisa todo antes de guardar.` No se muestra ningún nombre técnico
  de modelo ni secreto.
- El estado de carga conserva el prompt, evita cancelar accidentalmente y
  anuncia `Preparando borradores…`. Los errores explican la acción siguiente en
  español y no muestran respuestas crudas del proveedor.
- La respuesta es una lista escaneable de borradores, no un chat. Cada fila
  muestra título, tipo, relación, fecha u horario, estado y una advertencia
  textual cuando tiene indicadores `review_flags`.
- Cada borrador ofrece `Editar` y `Quitar`. La acción global `Guardar eventos`
  indica la cantidad y permanece deshabilitada si alguno no cumple las
  validaciones. Si hay grupos o asignaturas nuevas, la primera pulsación es
  `Confirmar y guardar` y enumera lo que se creará.
- Un resultado parcial mantiene visibles los borradores pendientes y explica
  que algunos ya fueron guardados.
- Estados obligatorios: panel inicial, prompt vacío, carga, respuesta vacía,
  borradores con revisión, propuesta de grupo nuevo, confirmación de creación,
  edición de borrador, guardado, éxito total, éxito parcial, error de sesión,
  error de catálogo y error del servicio IA.

### Detalle De Evento

- Se abre en una hoja; el calendario conserva su posición. Muestra el título
  como protagonista, la relación con su color y filas con icono para cuándo,
  dónde, tipo, atraso, estado, descripción y procedencia. Solo aparecen las
  filas con contenido.
- El detalle conserva la fecha programada original y añade `Fecha límite con
  atraso` calculada desde el término programado, junto con la descripción del
  descuento cuando exista.
- `Marcar como completado` es la acción principal; `Editar evento` la
  secundaria; `Eliminar evento` queda separada y pide confirmación. No se
  presenta éxito hasta recibir una respuesta válida del backend.

### Agenda, Búsqueda Y Filtros

- La Agenda es una sola línea de tiempo. Cada día es una página: a la izquierda
  el número grande y el día de la semana; a la derecha sus eventos en orden y,
  al final, los hábitos y tareas de ese día en una línea compacta.
- El primer día es siempre hoy, resaltado con la casilla, aunque no tenga
  eventos: en ese caso lo dice. Un cambio de mes se marca con su nombre.
- Cada evento se puede completar desde su casilla sin abrirlo, y se abre al
  tocar el resto de la fila. La fila muestra hora, título, relación con su color
  y lugar. `Completado` se escribe; `Pendiente` es el estado por defecto y forma
  parte del nombre accesible.
- La Agenda no muestra controles de desplazamiento propios; la navegación
  temporal permanece en las vistas que la necesitan. Los hábitos y tareas se
  proyectan en sus primeros catorce días.
- En eventos de todo el día, la fecha de término se muestra y se ocupa de forma
  inclusiva, aunque el adaptador visual convierta internamente el límite.
- La búsqueda permanece visible en escritorio junto a `Filtros`. Los filtros se
  abren en una hoja y se aplican de inmediato, con el calendario visible.
- Los filtros se organizan por tipo, estado, asignatura, grupo personal y rango
  de fechas. Varias opciones dentro de una categoría se seleccionan con lógica
  OR; categorías distintas se combinan con lógica AND.
- Con una búsqueda o filtro activo se muestra cuántos eventos quedan visibles y
  `Limpiar filtros`. Un resultado vacío explica si no hay eventos o si conviene
  cambiar los filtros.
- Búsqueda, filtros y Agenda comparten el mismo estado para que todas las vistas
  representen el mismo conjunto.

### Notas Markdown

- La pantalla se llama `Notas`. Su acción primaria es `Nueva nota`, disponible
  siempre; no existe un modo de configuración previo.
- Los destinos son una fila de fichas: `Todos los ramos`, cada asignatura, cada
  grupo personal y `Hábitos`. En móvil la fila se desplaza dentro de su propio
  espacio.
- Debajo, la lista de notas y la lectura comparten un solo panel. En escritorio
  la primera nota se abre sola para no mostrar un lector vacío; en móvil la
  lista ocupa la pantalla y abrir una nota la reemplaza, con `Volver a la
  lista`.
- La lista muestra título, un extracto del contenido, destino y actualización.
- La lectura es la vista principal, con una medida de 70 caracteres. `Editar` y
  el menú `⋯` con `Eliminar nota` están junto al título.
- El editor reemplaza la lectura en el mismo lugar. Al crear desde `Todos los
  ramos` se elige el destino; desde un destino concreto llega propuesto. Ofrece
  `Escribir` y `Vista previa`, y no ejecuta HTML ni enlaces inseguros.
- Salir de una edición con cambios sin guardar pregunta antes de descartarlos.
- Eliminar siempre requiere una confirmación accesible.
- Los estados visibles cubren destino sin notas, carga, guardado, guardado
  correcto, validación, error del backend y contenido vacío.

### Hábitos Y Tareas Recurrentes

- La cabecera muestra el título, `Nuevo hábito` y `Agregar con IA`, en ese
  orden. Debajo, un selector segmentado: `Hoy`, `Historial`, `Estadísticas` y
  `Tareas recurrentes`. En esta última la acción primaria es `Nueva tarea`.
- En móvil las acciones de la cabecera son iconos con nombre accesible y la
  última pestaña se abrevia `Tareas`, para que todo quepa sin desplazarse.
- `Hoy` comienza con la semana como siete casillas de día, con anterior,
  siguiente y `Hoy`. El día elegido usa la casilla rellena. Al lado, el avance
  real: `2 de 3 completados` y su barra.
- Al entrar o volver a `Hoy`, la superficie solicitará siempre la fecha local
  actual y no reutilizará una selección histórica anterior.
- Los hábitos del día forman una sola lista: primero lo pendiente y después lo
  resuelto. Cada fila tiene la casilla de completar, con el borde del color del
  hábito antes de marcarla, nombre, meta y relación con su nombre real.
- Los hábitos sin nada programado ese día, pausados o archivados quedan en una
  lista plegada, `Otros hábitos`, desde donde se pueden reanudar o editar.
- Un hábito medible muestra su avance (`20 de 30 minutos`) con barra y un campo
  para registrar. `Omitir` queda visible; Notas, Editar, Cambiar regla futura,
  Pausar y Archivar viven en el menú `⋯`.
- Volver a tocar una casilla completada quita ese registro. Es la corrección de
  un toque equivocado y no pide confirmación.
- El estado se escribe cuando aporta: `Parcial`, `Omitido`, `Incumplido` o
  `Completado`. Usa etiqueta y casilla, nunca solo color.
- El alta y la edición se abren en una hoja con los cinco pasos nombrados
  (`Básico`, `Medición`, `Frecuencia`, `Evaluación`, `Opciones`), el resumen de
  la regla siempre visible y validación por paso. Los presets de frecuencia
  aparecen antes que los controles personalizados.
- `Historial` muestra por hábito una cuadrícula de casillas, una por día, con el
  número y un signo de estado, y una leyenda textual. Parte con los últimos 14
  días, permite ver 28 y avanzar o retroceder por periodos. Tocar una casilla ofrece completar, omitir o quitar el registro. No
  depende del desplazamiento horizontal.
- `Estadísticas` muestra racha, mejor racha, cumplimiento, total y promedio por
  hábito. Parte con el mes actual y permite elegir `Día`, `Mes` o `Año`. No mezcla unidades. La coordinación con KOReader queda después de
  los resultados, plegada.
- Las tareas recurrentes se completan con la misma casilla. Cada fila muestra la
  regla y la próxima fecha; `Vencida` se destaca. Reprogramar, Editar, Cambiar
  regla futura, Pausar y Archivar viven en el menú. Su historial queda plegado. No
  muestran rachas.
- Editar una tarea modifica sus datos y su próxima ocurrencia; `Cambiar regla
  futura` abre un flujo separado con fecha efectiva y conserva la regla y el
  historial anteriores.
- Pausar y archivar son reversibles y explican que el historial se conserva.
- Las proyecciones del calendario son de solo lectura y ofrecen `Abrir en
  Hábitos`; no muestran controles de cumplimiento.
- Los filtros por texto, estado, tipo, relación y archivado viven en una hoja.
  El botón indica cuántos están activos y los valores se conservan al cerrarla.
  Los hábitos archivados están excluidos inicialmente.
- Mientras se cargan los hábitos se muestran esqueletos con `aria-busy`, nunca
  un estado vacío prematuro.
- Las notas de hábitos se consultan también desde `Notas`, pero se editan en
  `Hábitos`.

### Asignaturas Y Grupos Personales

- Cada asignatura se reconoce por su ficha: una casilla de su color con la
  abreviación. Junto a ella, nombre, sigla y cursos Canvas vinculados. Los
  grupos usan su inicial.
- La fila completa abre la edición; `Eliminar` vive en el menú `⋯` y pide
  confirmación.
- El formulario se abre en una hoja y muestra la ficha en vivo mientras se
  escribe la abreviación y se elige el color.

### Dispositivos KOReader

- La superficie vivirá en `/devices`. La lista de dispositivos es lo primero;
  `Conectar dispositivo` abre una hoja con el nombre y una ayuda explícita: la
  web genera un código numérico de seis dígitos para escribirlo en KOReader. El
  código vence en diez minutos y solo se puede usar una vez; no se pedirá
  correo, contraseña ni sesión adicional.
- Cada fila apila sus datos y sus acciones: nombre y estado, permisos como
  texto, último uso y fechas. Las acciones ocasionales viven en el menú `⋯`, por
  lo que nunca se superponen con los datos.
- Los dispositivos revocados quedan en una lista plegada, después de los activos.
- La página incluye también `Calendario del teléfono`, que solo puede activarse
  desde la app Android.
- Después de crear o regenerar, un panel de advertencia mostrará el token solo en
  memoria durante esa operación, con `Copiar token` y `Ocultar token`; esta ruta
  queda reservada para regeneración explícita. El alta normal mostrará un panel
  de emparejamiento con el código grande, su vencimiento y la instrucción para
  introducirlo en `Karenda > Vincular dispositivo` dentro de KOReader.
- El listado mostrará una fila por dispositivo con etiqueta, estado textual
  `Activo` o `Revocado`, fecha de creación, último uso y permisos. `Regenerar
  token` y `Revocar token` estarán en el menú de la fila y pedirán confirmación
  accesible.
- El scope opcional `write:event_status` no aparecerá en el formulario de
  vinculación y quedará desactivado por defecto. En la fila de un dispositivo
  activo sin ese scope, `Permitir cambios de estado` abrirá una confirmación que
  limitará claramente el permiso a marcar eventos propios como pendientes o
  completados. Con el permiso activo, la fila mostrará `Retirar permiso`; retirar
  o concederlo conservará el token actual y el resto de scopes. Los dispositivos
  revocados o vencidos no ofrecerán estas acciones, y los permisos de la fila
  incluirán `cambiar el estado de tus eventos` mientras el permiso esté activo.
- El código recién creado aparece dentro de la misma hoja, grande y con su
  vencimiento; al cerrarla se vuelve al listado actualizado.
- Los estados cubrirán carga inicial, lista vacía con siguiente acción, código
  recién creado, copia confirmada, código vencido, error de sesión, error de
  backend y revocación correcta. Los mensajes serán españoles y no incluirán
  secretos en errores.

### Superficies Nativas De KOReader

- La navbar de SimpleUI añadirá tres Quick Actions externas estables:
  `Calendario` para la agenda, `Notas` para la lectura de notas y `Karenda` como
  superficie unificada opcional. El plugin no editará la configuración ni los
  archivos de SimpleUI; la persona decidirá cuáles tabs conservar mediante la
  configuración normal de SimpleUI.
- El calendario y las notas usarán widgets nativos a pantalla completa, con alto
  contraste, tipografía del dispositivo y separación por líneas. No se copiarán
  tokens visuales de Tailwind ni se introducirán colores que no pueda representar
  bien una pantalla e-ink.
- La agenda ofrecerá las vistas `Agenda`, `Mes`, `Semana` y `Día`, en ese orden.
  Abrirá en `Agenda` y el encabezado mantendrá un selector segmentado persistente
  con un único modo activo. También mostrará el periodo activo y controles
  explícitos `Anterior`, `Hoy` y `Siguiente`; cambiar de modo o periodo no hará
  red mientras exista snapshot local.
- La web conservará una navegación común con `Calendario` y `Notas`. En el
  plugin, las acciones separadas abrirán cada superficie sin repetir botones de
  navegación; `Karenda` abrirá una superficie unificada con un selector superior
  compacto de dos opciones, `Calendario` y `Notas`, con una sola opción activa y
  sin navbar duplicada. `Actualizar` será siempre una acción explícita de fetch y
  vivirá en la cabecera nativa.
- Las vistas `Mes` y `Semana` conservarán una cuadrícula de siete columnas: cada
  celda mostrará el número de día y la cantidad de eventos con una notación
  compacta, destacará `Hoy` mediante texto y fondo, y permitirá abrir ese día.
  Los días exteriores al mes quedarán vacíos. Debajo se mostrarán resúmenes
  tocables sin saturar las celdas estrechas del dispositivo.
- La vista `Día` concentrará una fecha y `Agenda` listará únicamente los próximos
  eventos pendientes desde el cursor, agrupados por fecha completa. Las secciones
  de la fecha actual y del día siguiente escribirán `HOY` y `MAÑANA`; los eventos
  académicos pendientes añadirán una indicación textual de preparación o estudio.
  Los eventos completados seguirán visibles en `Mes`, `Semana` y `Día`. Cada
  evento abrirá un detalle desplazable sin acciones de escritura.
- Los horarios de eventos se presentarán usando el offset civil de la zona del
  snapshot, no la zona configurada por el sistema del lector; así una hora creada
  como 17:30 conservará 17:30 en el Kindle.
- Las notas se agruparán por asignatura o grupo personal. La lista mostrará
  título y actualización; el detalle mostrará Markdown seguro con títulos y
  subtítulos escalonados, negrita, cursiva y fórmulas renderizadas. Las variables
  matemáticas se distinguirán de los operadores y los exponentes/subíndices no
  se mostrarán como caret o guion bajo crudos; símbolos lógicos como `⊢` conservarán
  sus subíndices y `\ddagger` se normalizará al símbolo `‡`. Las etiquetas de flecha
  se elevarán sin convertir sus elementos contiguos en bloques, para que una fórmula
  de bloque permanezca en una línea cuando quepa en la pantalla. Las listas HTML
  `ol` y `ul` reservarán `1em` de margen y `1em` de padding interno para que sus
  marcadores no queden recortados en el borde izquierdo del `TextViewer`; el
  ajuste será local a la lectura Markdown y no cambiará la geometría del
  calendario. La navegación de filtros usará una jerarquía de ancho completo:
  `Todos los ramos` será la acción académica principal, las asignaturas se
  distribuirán en filas legibles y los grupos personales conservarán una sección
  independiente.
- La cabecera propia será la primera fila y tendrá la X de cierre en la esquina
  superior derecha. El botón compacto de actualización estará inmediatamente a
  su izquierda, en la misma cabecera, tanto en calendario como en notas aunque
  cambie el subtítulo. El símbolo tendrá un nombre accesible o ayuda equivalente
  cuando la plataforma lo permita; la acción seguirá conservando un objetivo
  táctil nativo.
- Cuando SimpleUI o KOReader ya dibuje una navbar inferior, la superficie
  reservará su alto real y dejará esa franja visible. Los gestos dirigidos a otra
  acción no se consumirán: primero llegará el callback de la navbar y después se
  cerrará la superficie en el siguiente ciclo. Ese cierre se tratará como una
  transición de navegación: no solicitará un repintado intermedio de la vista
  que queda debajo ni restaurará durante ese instante el indicador temporal de
  Karenda, para que el destino seleccionado se pinte directamente sin mostrar
  Home entre ambas vistas. Mientras una acción separada esté abierta, su Quick
  Action marcará el indicador activo correspondiente. Mientras la superficie
  unificada esté abierta, marcará `Karenda`; cambiar entre sus dos opciones
  conservará ese indicador y actualizará el contexto visible de calendario o
  notas. Una navegación posterior conservará su propia selección.
- Cada fila de evento pendiente mostrará una cuenta regresiva breve. La fecha
  final de un evento multidiario será su fecha de entrega; se usarán `Hoy`,
  `Mañana`, `Faltan N días` y `Vencido hace N días`. Un evento completado
  conservará `Completado` sin una cuenta obsoleta.
- Los iconos de Quick Actions serán locales, monocromos y lineales en una caja
  `48x48`. El calendario usará un marco con anillas, las notas una hoja con
  pliegue y líneas, y `Karenda` combinará ambas ideas con una silueta simple,
  evitando masas rellenas, color y detalles ilegibles.
- Una vista con snapshot local se abrirá inmediatamente y no hará red implícita.
  Si no existe caché, la primera apertura podrá ejecutar una sincronización
  explícita y después mostrar la vista o un estado vacío claro.
- Al tocar `Actualizar` desde Calendario o Notas se mostrará el estado no
  descartable `Actualizando calendario y notas…`. La respuesta actualiza el
  snapshot completo de ambos destinos; después se reconstruirá la vista activa
  y se mostrará una notificación breve indicando si se recibieron datos nuevos o
  si el snapshot ya estaba al día (`304`).
- Cada superficie definirá los estados de caché disponible, carga inicial, sin
  datos, error de sincronización y contenido vacío. Los mensajes serán españoles
  y no expondrán el token.
- La vista visible actualizará el contexto singleton de Karenda (`calendar`,
  `note` o `none`). Al cerrar la superficie se limpiará el contexto; el
  salvapantallas no podrá iniciar sincronizaciones.

#### Agenda Para E-Readers

- El caso principal es dejar la pantalla abierta para consulta. La apertura
  predeterminada será `Agenda`, centrada en la fecha local real del dispositivo,
  y no un diálogo modal ni una lista de controles.
- La jerarquía será: periodo y selector segmentado en cabecera, grupos de fecha y
  eventos, y al final navegación secundaria. Los controles de periodo se
  mantendrán en un pie fijo para que el contenido domine la primera pantalla.
- Los encabezados, avisos y vacíos serán widgets de texto, nunca botones
  deshabilitados. Toda información esencial usará negro sobre blanco; el gris se
  reservará para el fondo de `Hoy` y metadata no esencial.
- Las filas de evento tendrán dos regiones: fecha/rango y contenido. El título
  ocupará la primera línea; la segunda escribirá tipo, relación y estado. Mes y
  Semana mostrarán hasta cuatro próximos eventos del periodo y señalarán cuántos
  continúan en `Agenda`. Agenda separará `HOY`, `MAÑANA` y el resto de fechas
  completas, mostrando solo eventos pendientes; una señal textual adicional
  marcará lo académico pendiente.
- La semana empezará en lunes. La leyenda `día · eventos` explicará el conteo de
  la cuadrícula, y hoy añadirá corchetes para no depender solo del tono.
- El selector segmentado usará una sola fila, cuatro etiquetas cortas y fondo
  gris claro más negrita para el modo activo, en el orden `Agenda`, `Mes`,
  `Semana`, `Día`. La selección será visible sin depender exclusivamente del
  contraste de gris.
- El layout usará `Screen`, `Size`, `TitleBar`, `ButtonTable`,
  `ScrollableContainer`, `TextWidget` y `TextBoxWidget`. Se recalculará al cambiar
  geometría y mantendrá el mismo orden en vertical y horizontal; el cuerpo será
  desplazable cuando la altura no alcance.
- La apertura y el cierre normal solicitarán `flashui` para limpiar ghosting;
  el cierre que forma parte de un cambio de navbar omitirá el repintado
  intermedio y dejará que el destino solicite el refresco apropiado. La
  navegación normal usará `ui` y el feedback táctil nativo podrá usar `fast`.
  Mientras la vista esté abierta solo se programará una comprobación local del
  siguiente cambio de día, cancelada al cerrar.
- El análisis y sus fuentes están en
  `docs/koreader-static-calendar-study.md`.

### Creación Asistida De Hábitos

- La acción `Agregar con IA` vivirá junto a `Nuevo hábito` en la cabecera de
  Hábitos y abrirá un panel con la misma jerarquía que `AiEventPromptPanel`:
  explicación breve, textarea de máximo 4000 caracteres, cancelar y preparar
  borradores.
- La revisión reutilizará `HabitForm` para conservar sus cinco pasos, resumen
  de regla, relaciones y validación. La lista de borradores mostrará nombre,
  tipo, meta, frecuencia y fecha de inicio, con acciones `Editar` y `Quitar`.
- Los estados serán inicial, carga no descartable, respuesta vacía, revisión,
  guardado, éxito parcial, error de sesión, error de catálogo, error de modelo
  y límite temporal. El estado de límite usará el mismo aviso español que
  Calendario y no ofrecerá reintento automático.
- La confirmación será explícita y el panel conservará los borradores que no
  se hayan podido guardar. En móvil los botones se apilarán; en escritorio la
  acción primaria permanecerá al final del flujo y los mensajes usarán
  `aria-live`.
- El panel tendrá un switch `Creación rápida` / `Creación guiada`, con la
  primera opción activa por defecto. El modo guiado abrirá un diálogo accesible
  con una pregunta por pantalla, alternativas de selección única, `Otro` con
  campo de texto y `No me importa`; mostrará progreso `Pregunta N de M`.
- El contrato de preguntas no dependerá de componentes web: cada opción tendrá
  identificador estable y etiqueta en español, y las respuestas conservarán
  `question_id`, `option_id`, `other_text` y `no_preference` para Android.
- El selector de modo mostrará siempre `Rápida` y `Guiada` dentro de un control
  con borde, thumb y contraste suficiente; el estado activo no dependerá solo
  del color.
- La creación asistida se abre en la misma hoja que el formulario manual.

## Estados Y Calidad

### Sincronización Con Canvas

- Canvas vive en `/canvas` dentro de `Organización y conexiones`; no compite
  con Calendario, Hábitos y Notas como destino principal.
- El encabezado de la superficie muestra `Canvas`, una explicación breve y la
  acción `Sincronizar ahora` solo cuando existe una conexión utilizable.
- La conexión usa un panel único con token tipo contraseña, fecha de vencimiento
  y ayuda visible que indica que el secreto no vuelve a mostrarse. El estado
  conectado reemplaza el formulario por metadatos seguros y acciones explícitas
  `Reemplazar token` y `Desconectar`.
- La jerarquía posterior es: estado de conexión; asignaturas pendientes de
  vinculación; bandeja de revisión. Los conteos usan texto, no solo color.
- La vinculación de cursos presenta el curso Canvas y un selector de asignatura
  propia; `Crear asignatura` revela nombre, sigla, abreviación y color editables
  sin abandonar la revisión.
- Cada actividad pendiente muestra primero fuente, asignatura, categoría
  sugerida, abreviación detectada y fecha/hora. Debajo compara el cambio propuesto con hasta cinco eventos
  existentes y ofrece `Vincular con existente`, `Crear evento` e `Ignorar`.
- La bandeja identifica siempre la asignatura a partir del curso Canvas
  vinculado, aunque el anuncio no repita su nombre. Cada tarjeta usa una línea
  de borde y un punto de color del ramo, acompañados por el nombre textual para
  no depender solo del color.
- Las categorías confirmables se muestran en este orden: `Control`, `Tarea`,
  `Actividad`, `Proyecto`, `Entrega`, `Prueba`, `Examen` y `Seminario`.
  Interrogación, I1 y P1 se presentan como `Prueba`; AC01, Actividad 1 y
  variantes equivalentes muestran la abreviación detectada junto al título.
- Cuando un anuncio aporta fecha relativa, hora o duración, la tarjeta muestra
  inicio y término propuestos y conserva un resumen filtrado como descripción
  candidata. Si no hay fecha explícita ni relativa, se mantiene la acción manual
  de confirmar fecha antes de crear; al actualizar un evento, la fecha existente
  no se reemplaza por el día de publicación. Si la descripción actual coincide
  solo con el extracto Canvas anterior, la revisión permite sustituirla por el
  resumen académico sin arrastrar saludos o PS.
- Las diferencias por campo se presentan en dos columnas desde `md`; en móvil
  se apilan con etiquetas `Karenda` y `Canvas`. Un conflicto usa
  `warning-soft`, conserva el valor local y exige una acción explícita.
- Los anuncios se identifican como propuestas, nunca como cambios ya aplicados.
  Se muestra un extracto sanitizado, el campo afectado y un enlace al origen;
  no se renderiza HTML remoto.
- La alerta de vencimiento aparece dentro del estado de conexión siete días
  antes. `Requiere reconexión` usa texto y acción, no solo color rojo.
- La lista de asignaturas marca con una etiqueta textual qué asignaturas tienen
  cursos Canvas vinculados. En `Editar asignatura`, un bloque `Vínculos Canvas`
  muestra cada curso y ofrece `Desvincular`; la acción exige confirmación y
  explica que los eventos históricos se conservarán.
- El encabezado del calendario conserva `Nuevo evento` y `Agregar con IA` como
  acciones principales. Cuando Canvas está conectado añade `Sincronizar Canvas`
  como acción secundaria, con un estado `Sincronizando…` y una región
  `aria-live` para el resultado.
- Carga, sincronización, lista vacía, ejecución parcial, token vencido,
  conflicto y error conservan la misma región para evitar saltos. Los mensajes
  usan `aria-live`; durante una mutación se deshabilitan acciones duplicadas.
- El token nunca se vuelve a dibujar tras enviarse. Los enlaces a Canvas abren
  fuera de Karenda; en Android usan el comportamiento externo definido por la
  spec de plataforma.
- Los objetivos táctiles mantienen 44 px, el foco es visible y el orden de
  teclado sigue conexión, cursos y revisiones. No se usan gradientes, tarjetas
  decorativas ni animaciones ajenas al cambio de estado.

### Conexiones MCP

- Las conexiones de agentes viven en `Conexiones` con el nombre `Asistentes` y
  no compiten con Calendario, Hábitos y Notas. La pantalla explica que son
  conexiones MCP y muestra la dirección que se pega en Claude u otro cliente,
  con `Copiar dirección`.
- La autorización ocurre en el navegador dentro de Karenda. La pantalla
  identifica el cliente solicitante, explica cada permiso en español y ofrece
  Autorizar y Cancelar con igual visibilidad. También indica hasta qué hora es
  válida la solicitud de consentimiento.
- Los permisos se agrupan por área: Cuenta, Eventos, Notas, Hábitos y las demás
  que pida la solicitud.
- Sobre la lista de permisos se ofrece `Seleccionar todos`; la
  acción selecciona exactamente los permisos que se muestran para esa solicitud,
  incluidos los de escritura, borrado, Canvas e IA. Al quedar todos marcados,
  la acción pasa a `Quitar selección`. Una selección parcial se completa al
  seleccionar todos. Esta acción solo cambia las casillas: nunca concede el
  acceso sin pulsar `Autorizar Karenda`.
- El estado parcial o total de la selección se comunica en texto, no solo por
  color. La acción masiva usa los mismos estilos de foco, altura táctil y
  adaptación móvil que el resto de los controles.
- Los permisos de lectura, escritura y borrado se distinguen en una lista
  legible. El alcance de borrado requiere una explicación directa y no se
  activa por defecto.
- La lista de conexiones muestra cliente, fecha autorizada, último uso y
  permisos por área; cada fila ofrece Revocar acceso. Con más de un cliente, una
  acción adicional los revoca todos. Las conexiones revocadas quedan plegadas. La confirmación explica el efecto antes de completarse.
- Nunca se muestran tokens, códigos OAuth, refresh tokens ni secretos. Los
  ejemplos de instalación guían al harness sin pedir copiar credenciales.
- Estados explícitos: cargando, listo para autorizar, autorizado, cancelado,
  vencido, revocado, reconexión requerida, límite y error. Los errores indican
  una acción segura sin revelar detalles internos.
- El consentimiento y la revocación se completan con teclado y lector de
  pantalla, conservan foco visible, contraste y objetivo táctil mínimo de 44 px,
  y se adaptan a móvil. Los scopes no se esconden en texto secundario ni se
  comunican solo con color.

Cada superficie interactiva debe definir default, hover, focus, active,
disabled, loading, error y empty. La revisión aplica estas preguntas de
Impeccable antes de cerrar una tarea:

1. `shape`: ¿la jerarquía resuelve la tarea principal y sus estados?
2. `critique`: ¿la interfaz es clara, escaneable y reconocible sin adornos?
3. `audit`: ¿los nombres, focos, contrastes, tamaños táctiles y breakpoints son
   accesibles?
4. `polish`: ¿los tokens y componentes se mantienen consistentes sin caer en
   tarjetas, gradientes, glassmorphism, tipografía decorativa o animaciones sin
   propósito?

Las transiciones se limitan a cambios de estado y duran aproximadamente
`150–250ms`, respetando `prefers-reduced-motion`. No se usarán gradientes,
glassmorphism, iconos emoji, texto gris sobre superficies de color, radios
excesivos ni valores visuales aislados sin documentar.
### Canvas: conexión y diagnóstico

La página Canvas debe mostrar junto al estado de conexión un control select
``Ventana histórica`` con opciones de 7, 30, 90, 180 y 365 días. El texto debe
explicar que controla cuánto retroceden anuncios, páginas, actividades y
eventos del curso; al guardar se informa que la siguiente ejecución volverá a
leer ese periodo.

El historial de sincronizaciones debe mostrar los avisos sanitizados de una
ejecución parcial debajo del estado, sin obligar a buscar una propuesta en la
bandeja. Una bandeja vacía se mantiene como estado independiente y no debe
presentarse como evidencia de que una sincronización no tuvo avisos.

En Android, la pantalla conserva el mismo diseño responsive. Si la sesión
necesita renovarse, el mensaje debe indicar que se inicie sesión nuevamente,
no atribuir el problema a la conexión de red cuando el dispositivo sí tiene
acceso. Si no se puede comprobar la sesión, el estado de error ofrece dos
acciones separadas: `Intentar nuevamente` para repetir la comprobación y
`Iniciar sesión nuevamente` para limpiar la sesión local y abrir el formulario
de acceso. La segunda acción conserva la ruta protegida para continuar después
de autenticar y debe mantener objetivos táctiles de al menos 44 px.

### Coordinación De Estadísticas De KOReader

- La vista `Estadísticas` conservará un panel plegado de configuración de
  KOReader y Anki debajo de los resúmenes de hábitos. El panel explicará que la fuente es
  diaria, mostrará el dispositivo autorizado y separará las métricas pendientes
  de las ya vinculadas.
- Para cada métrica (`Páginas leídas`, `Tiempo de lectura`, `Libros terminados`
  y `Cartas revisadas de Anki`) se elegirá explícitamente un hábito compatible o
  `Crear un hábito nuevo`. La creación pedirá nombre y meta diaria; no se
  vinculará una métrica por coincidencia automática de nombre.
- Las métricas vinculadas mostrarán el hábito, el último envío y los estados
  `Activa`/`Pausada`, con una acción reversible. Si no hay un dispositivo con
  permiso de escritura de hábitos, se mostrará un vacío accionable hacia
  `Dispositivos`.
- Los resúmenes ofrecerán un selector segmentado de tres opciones: `Día`,
  `Mes` y `Año`. El rango se podrá ajustar con fechas y los totales se
  calcularán desde los registros diarios. Un resumen con al menos un registro
  importado indicará `Incluye datos de KOReader`.
- La carga, guardado, error y éxito usarán `aria-live` y mensajes en español.
  El panel no expondrá tokens ni hará sincronización de red implícita desde la
  pestaña de estadísticas; la sincronización diaria la inicia KOReader al
  reanudar con conexión.

### Sincronización Con El Calendario Android

- La configuración completa vive en `Dispositivos`. En la app Android el
  calendario muestra además una franja de una línea con el estado y la acción
  principal; en el navegador el calendario no la muestra, porque ahí no puede
  activarse.
- La superficie funciona como una franja operativa compacta: estado actual,
  última sincronización y una acción principal. Al estar desconectada ofrece
  `Conectar calendario del teléfono`; al reanudar una conexión pausada ofrece
  `Reanudar sincronización`; al estar activa ofrece `Sincronizar ahora` y
  `Pausar`.
- La acción de conexión explica que Android pedirá acceso a calendarios. La
  app solicita permiso solo después de pulsar conectar. Si se deniega, muestra
  un mensaje recuperable con la ruta `Ajustes > Aplicaciones > Karenda >
  Permisos > Calendario`.
- Una sección de detalles enumera asignaturas y grupos personales sincronizados,
  y aclara que la app crea un calendario separado por categoría en el teléfono.
  El color siempre va acompañado del nombre de la categoría.
- En cada calendario local, el título original del evento aparece primero y la
  categoría se agrega al final, separada con `·`: `Control 1 · ALG` o
  `Cita médica · Salud`. Para asignaturas se usa la abreviación, luego el código
  y después el nombre como alternativa; para grupos personales se usa el nombre
  del grupo.
- La explicación principal deja claro que no hace falta Google Calendar, que
  Android pedirá el permiso al conectar, cuál es el ritmo de sincronización y
  que Huawei Health solo podrá mostrar calendarios locales que reconozca. Dice
  expresamente que los cambios pendientes se copian al volver a abrir Karenda
  y que la integración no crea alarmas.
- La franja indica que Karenda manda los cambios, que no se importan ediciones
  realizadas fuera de Karenda y que no se crean avisos automáticos. Aclara que
  la app sincroniza al abrirse o reanudarse y cada quince minutos mientras
  permanece activa; cerrada, la próxima sincronización ocurre al volver a
  abrirla.
- En navegador, `Dispositivos` explica que la conexión directa requiere la app
  Android instalada. No sugiere Google Calendar, CalDAV ni una cuenta externa.
- Los estados `no disponible`, `sin permiso`, `sincronizando`, `sincronizado`,
  `pausado` y `error` usan texto en español y una región `aria-live`. Las
  acciones tienen foco visible, altura táctil mínima de 44 px y se deshabilitan
  mientras una sincronización está en curso.
- El diseño hereda los tokens de Karenda: superficie blanca, borde sutil,
  texto oscuro, acento verde petróleo y colores de categoría. No usa tarjetas
  anidadas, insignias solo de color ni nuevos estilos globales.

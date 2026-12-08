# Motor de reglas del SGI-PAE (propuesta)

Sistema aparte, solo pantallas (Angular 22, sin servidor). Se entra con el ingreso único (SSO). Los datos que vienen con el código son ficticios, menos los feriados oficiales y las normas públicas.

## Cómo correrlo

1. El SSO (`sso-propuesta`) en http://localhost:4320
2. Este proyecto: `npm install` y `npx ng serve --port 4321`
3. Abrir http://localhost:4321 o entrar al SSO y elegir Motor de reglas

Los datos se guardan en el navegador. El SSO y el motor se hablan por un marco oculto (`/sso/puente`), que reemplaza a las llamadas al servidor.

## Cómo está ordenado

Proceso → regla → ítems. Cada regla pertenece a uno o varios sistemas.

- **Depende de cada caso**: ítems con condiciones unidas por y / o. Manda el primero que se cumple.
- **Se calcula**: fórmula guiada, paso a paso, con números y fechas.
- **Un valor para todos**: un número, un plazo o un límite.

Una regla puede usar el resultado de otra, también de otro proceso. Las **situaciones** cambian varias reglas a la vez, por un tiempo y sin tocarlas: en un lugar (friaje), en un lote (bloqueado), con un proveedor (suspendido), en un colegio (sin clases) o en lo que se agregue al catálogo A qué le pasa.

## Qué procesos trae

Solo los que tienen un flujo de verdad: cada regla usa lo que respondió la anterior.

- **Planificación**: del listado de colegios al costo de cada ítem.
- **Pagos a proveedores**: de la entrega al monto que se paga. Usa el plazo que sale de Planificación.
- **Seguridad**: quién entra, cómo y por cuánto tiempo.

Seguridad viene con el código. Las otras dos llevan cifras de trabajo y se comparten aparte (ver Plantillas).

## Cómo se usa

- **Lienzo del proceso** (Cómo se conectan): una regla nueva se jala desde Regla nueva; una de otro proceso se trae desde Regla que ya existe. Para conectar, se jala un punto verde hasta la otra regla. Cada regla tiene cuatro puntos; la línea busca sola el mejor lado y con clic derecho se elige otro. Al entrar a un proceso o a una regla el menú se guarda solo y vuelve al salir (las rutas con `amplio` en `app.routes.ts`). Ver en grande usa toda la pantalla.
- **Con qué responde una regla**: una lista, sí o no, un número, una fecha o un texto, siempre a la vista al inicio de la regla. Las respuestas de una lista se escriben ahí o en el mismo ítem que las usa. Al mirar otro tipo y volver no se pierde lo escrito.
- **Varias respuestas a la vez**: con Puede dar varias, un ítem responde con más de una opción de la lista (los documentos que faltan en un expediente). Sigue mandando el primer ítem que se cumple: las respuestas de dos ítems no se suman.
- **Tabla**: los ítems se ven uno por uno o como una tabla de Excel, con una columna por dato. Con más de 12 ítems se abre así. Una celda se llena escribiendo (Sí, 5 a 10, > 3, hasta 2000) y la tabla se copia y se pega de Excel, hasta 5,000 filas. Con más de 30 ítems se puede buscar. Antes de usar lo pegado se ve qué no se entendió y qué datos u opciones se crearían. Avisa qué combinaciones se quedan sin respuesta; lo mira en un día normal, sin situaciones, y no lo hace con textos libres.
- **Decimales**: una fórmula redondea, corta (7.489 queda en 7.48) o va hacia arriba (7.42 envases son 8).
- **Días hábiles**: una fórmula puede sumar o contar días hábiles. Se salta los fines de semana, los feriados de todo el país y los de la región del caso. La región sale del nombre de la unidad territorial, porque el SSO no la manda.
- **Qué fecha manda**: en la ficha se elige la fecha que decide qué versión le toca a cada caso (la firma del contrato, por ejemplo). Sin ella, manda el día en que se consulta. La siguen también las reglas que usa.
- **Probar muchos casos** (Desde Excel, en Probar): se arrastra un Excel (.xlsx) o un CSV, o se pegan las celdas, hasta 5,000 casos. Dice qué responde a cada uno y, si la regla está cambiando, en qué se diferencia de hoy: cuántos cambian, en qué y, si es dinero, cuánto más o cuánto menos en total. Con la columna Debe responder revisa que coincida. Los casos pegados no se guardan.
- **Corrida** (Hacer una corrida, en el proceso): todas las reglas del proceso, una tras otra y con los mismos datos. Cada categoría es un paso, en el orden en que están en el proceso.
  - Un caso: se cambia un dato y se ve qué responde cada regla. Los casos se guardan en el proceso.
  - Desde Excel: se arrastra el archivo a cualquier parte de la pantalla, hasta 100,000 filas. Reconoce las columnas por su título. Lo que no vino se escribe una vez y vale para todas, o se dice en qué columna está; mientras falte, cada regla lo avisa. Si el archivo ya traía la respuesta de una regla, dice si coincide. Se descarga el mismo archivo con una columna más por regla. Cada fila usa la versión que le toca por su fecha, o el borrador si la regla nunca se publicó. El archivo no se guarda.
  - Resultados: juntan las filas del archivo en la tabla que se necesita, por ejemplo el costo de cada ítem. Se elige por qué se junta, qué se suma y qué filas entran. Al abrir una fila se ven los colegios que la forman. Se descarga en Excel. Avisa si el mismo caso viene en varias filas, porque el total saldría de más.
- **Plantillas**: un proceso ya armado, con sus datos, reglas, casos y resultados. Son dos archivos, `planificacion.json` y `pagos.json`. Van en `public/plantillas/` y se cargan solos al abrir, sin tocar lo que la persona ya cambió. Esa carpeta no se sube a git porque lleva cifras de trabajo; sin ella, el motor abre solo con Seguridad. Al cambiar una plantilla hay que subirle el número en `version`.
- **Los procesos de ejemplo de antes**: se quitan una sola vez al abrir. Queda una copia en el navegador (`motor-reglas:v1:quitado`) y se anota en la Bitácora.
- **Clic derecho**: en reglas, líneas, ítems, fórmulas, casos y listas.
- **Situaciones**: se agregan en su pantalla, con Otra situación en el lienzo, o con clic derecho en una regla, en Prever una situación. Si la regla ya la tiene, sale con un check. En el lienzo salen agrupadas por a qué le pasan y se buscan por su nombre o por lo que explican: lluvia encuentra El Niño. El nombre se puede corregir mientras no esté en una regla aprobada o publicada.
- **Catálogos**: son los mismos para todos los procesos. No se repiten por mayúsculas ni tildes, y lo que falta se crea desde la misma regla.
  - Datos: con lo que se arman las condiciones.
  - Categorías: si se cambia el nombre, cambia en todas las reglas. Si ya hay otra con ese nombre, se unen.
  - Normas: cada una tiene las palabras con las que se sugiere y dice si sigue vigente. Si una ya no rige, sus reglas lo muestran y ofrecen la que la reemplaza. Al corregirla, lo aprobado y lo publicado no cambian. Se le adjunta su archivo (PDF, Word o imagen, hasta 20 MB). Al cambiarlo se pide el motivo y el anterior queda guardado, con quién lo subió y cuándo. Una norma con archivos no se quita: se marca como Ya no rige.
  - Feriados: los del país y los de cada región, con los años que faltan cargar. Los fijos se repiten cada año desde 2026; Semana Santa, los regionales y los días no laborables solo están para 2026.
  - A qué le pasa: lo que una situación puede afectar. Empieza con lugar, lote, proveedor y colegio. Se agrega aquí o con Otro al crear la situación. Se quita si ninguna situación lo usa, y su nombre ya no cambia cuando se activó una.
- **Ideas y consejos**: en Para qué sirve, en el sustento y mientras se arma la regla. Salen de una lista escrita a mano, comparando palabras de la misma familia (dieta, dietas; alimento, alimentación). No hay inteligencia artificial ni consultas a internet, y cada sugerencia dice por qué sale.
- **Línea de tiempo**: cada cambio queda con quién lo hizo, su hora, su antes y después, aunque haya varios el mismo día. Desde ahí también se abren los archivos. ¿Cuál regía un día? muestra las versiones con su hora.
- **Aprobar**: quien creó o cambió una versión no la aprueba, aunque su perfil se lo permita. Tiene que hacerlo otra persona.
- **Permisos**: vienen del SSO. Quien solo consulta puede probar las reglas, pero no cambia nada de los demás.

## Frente al TDR N.° 210

- Cubre: parámetros, tablas de decisión, código, versión, vigencia, ámbito, sustento, dueño y los estados borrador, aprobada y publicada. Las versiones anteriores no se modifican.
- Va más allá y hay que acordarlo con el área usuaria: fórmulas guiadas (el TDR excluye las fórmulas libres), situaciones, el lienzo, los resultados y más de tres reglas.
- Por confirmar: las cifras de Seguridad son ficticias y las de las plantillas las tiene que revisar el área. Qué fecha manda en cada regla lo decide el área. Los feriados de 2027 se cargan cuando se publiquen. Las 11 normas públicas del catálogo empiezan Por revisar: alguien del área debe confirmar su número y si siguen vigentes. La directiva de seguridad es ficticia.
- No incluye: un servidor. Los archivos y los datos se guardan solo en el navegador donde se usó.
- No incluye: conectar los sistemas reales del PAE para que consulten las reglas.

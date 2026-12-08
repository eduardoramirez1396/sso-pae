# Motor de reglas del SGI-PAE (propuesta)

Sistema aparte, solo pantallas (Angular 22, sin servidor). Se entra con el ingreso único (SSO). Todos los datos son ficticios.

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

Una regla puede usar el resultado de otra. Las **situaciones** cambian varias reglas a la vez, por un tiempo y sin tocarlas: en un lugar (friaje), en un lote (bloqueado), con un proveedor (suspendido) o en un colegio (sin clases).

## Cómo se usa

- **Lienzo del proceso** (Cómo se conectan): una regla nueva se jala desde Regla nueva; una de otro proceso se trae desde Regla que ya existe. Para conectar, se jala un punto verde hasta la otra regla. Cada regla tiene cuatro puntos; la línea busca sola el mejor lado y con clic derecho se elige otro. Ver en grande usa toda la pantalla.
- **Clic derecho**: en reglas, líneas, ítems, fórmulas, casos y listas.
- **Categorías**: se crean en Editar del proceso, o escribiéndolas en la regla. Si se cambia el nombre, cambia en todas sus reglas.
- **Ideas y consejos**: en Para qué sirve, en el sustento y mientras se arma la regla. Son sugerencias: la norma se revisa antes de publicar.
- **Historial**: cada cambio queda con su antes y después, aunque haya varios el mismo día. ¿Cuál regía un día? muestra las versiones con su hora.
- **Permisos**: vienen del SSO. Quien solo consulta puede probar las reglas, pero no cambia nada de los demás.

## Frente al TDR N.° 210

- Cubre: parámetros, tablas de decisión, código, versión, vigencia, ámbito, sustento, dueño y los estados borrador, aprobada y publicada. Las versiones anteriores no se modifican.
- Va más allá y hay que acordarlo con el área usuaria: fórmulas guiadas (el TDR excluye las fórmulas libres), situaciones, el lienzo y más de tres reglas de ejemplo.
- Por confirmar: todas las cifras (gramos, días, porcentajes, plazos) son ficticias. Quien aprueba puede aprobar una regla que hizo; falta decidir si eso se permite. Las normas sugeridas deben revisarse en su texto vigente.
- No incluye: conectar los sistemas reales del PAE para que consulten las reglas.

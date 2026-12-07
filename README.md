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

Una regla puede usar el resultado de otra. Las **situaciones** (fenómeno de El Niño, friaje) cambian varias reglas a la vez, en un lugar y por un tiempo, sin tocar las reglas.

## Frente al TDR N.° 210

- Cubre: parámetros, tablas de decisión, código, versión, vigencia, ámbito, sustento, dueño y los estados borrador, aprobada y publicada. Las versiones anteriores no se modifican.
- Va más allá y hay que acordarlo con el área usuaria: fórmulas guiadas (el TDR excluye las fórmulas libres), situaciones y más de tres reglas de ejemplo.
- Por confirmar: todas las cifras (gramos, días, porcentajes, plazos) son ficticias.
- No incluye: conectar los sistemas reales del PAE para que consulten las reglas.

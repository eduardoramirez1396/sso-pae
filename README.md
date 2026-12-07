# SGI-PAE · Ingreso único (prototipo de SSO)

Prototipo **solo de front-end** del ingreso único del Sistema de Gestión Integral del PAE (SGI-PAE).
No hay backend ni base de datos: todo se simula en el navegador (memoria + `localStorage`).
Los datos son **ficticios**: no hay DNI, nombres reales ni RUC completos.

Hecho con Angular 22 (standalone, signals, zoneless), TypeScript estricto y Tailwind CSS 4.

## Cómo levantarlo

```bash
cd sso-propuesta
source ~/.nvm/nvm.sh && nvm use 22
npm install
npx ng serve --port 4320
```

Abre http://localhost:4320. Contraseña de todos los perfiles de prueba: `Clave.Demo.2026`.

Para compilar: `npx ng build`.

**Correos de prueba (opcional):** si tienes [Mailpit](https://mailpit.axllent.org) en `localhost:8025`, los códigos
de doble factor también llegan ahí. El servidor de desarrollo los envía por el proxy `/mailpit` (`proxy.conf.json`).
Sin Mailpit, el código se ve igual en el buzón simulado de la pantalla de verificación.

## Cómo se empieza

En el ingreso, la pestaña **Perfiles de prueba** pone la contraseña con un clic y **se detiene en el doble factor**:
hay que escribir el código del correo o de la app autenticadora (se ve en el buzón simulado y, si está, en Mailpit).

| Perfil | Qué puede hacer |
|---|---|
| **Lucía Ferrer** · Oficial de seguridad | Es el súper administrador: toda la consola. Publica políticas, desbloquea, reactiva, rota claves y registra aplicativos. |
| **Martín Rojas** · Administrador de accesos | Identidades, aplicativos, cuentas de servicio. No publica políticas ni desbloquea. |
| **Carmen Aliaga** · Responsable de accesos de UT Amazonas | Administración delegada: crea, importa, suspende y da accesos solo en su unidad. Lo que crea queda **por aprobar**. |
| **Jorge Paredes** · Miembro de CGC | Su política deja el doble factor como opcional. |
| **Elena Campos** · Proveedora | Externa. Código al correo en cada ingreso. |
| **Raúl Mendoza** · Personal en campo | Sesión de 12 h, app autenticadora, sesión sin señal (anulación pendiente). |

### Orden de puesta en marcha

El Resumen muestra la ruta en 7 pasos. El menú sigue el mismo orden y cada pantalla lleva su número de paso:

1. **Unidades** (Oficial de seguridad): sede central, oficinas de la sede, UT, comités y empresas: todo es una unidad. Todo selector de unidad sale de aquí.
2. **Catálogos generales** (Oficial de seguridad): los **tipos de usuario** y las listas de los formularios. La
   **política de ingreso** de cada tipo (doble factor, duración de sesión, bloqueo y primera contraseña) está en
   **Políticas de ingreso**.
3. **Aplicativos y perfiles** (Administrador de accesos): registrar el aplicativo, su estructura y sus perfiles.
4. **Responsables** (Oficial de seguridad): una persona por unidad que administra a su gente, con límites.
5. **Usuarios** (responsables y administradores): altas una por una o desde un archivo, con los datos de la persona.
6. **Accesos** (responsables y administradores): **Dar acceso** a una persona, a varias o a un grupo.
7. **Revisión periódica** (Oficial de seguridad): cada responsable confirma los accesos de su gente.

## Qué simula cada pantalla

### Ingreso único (idp)
- **`/sso/ingreso`**: perfiles de un clic o usuario y contraseña. Mensaje genérico que no revela si la cuenta existe.
  Bloqueo al llegar a los intentos de la política (5 por defecto) con correo de aviso.
- **`/sso/verificacion`**: segundo factor según el tipo de usuario. Código de 6 cifras al correo (vence en 5 min,
  sirve una vez, se guarda solo su huella), reenvío con espera de 30 s y máximo 3, o TOTP (RFC 6238) con registro
  de la app la primera vez. Un código errado cuenta como intento fallido.
- **`/sso/recuperar`** y **`/sso/restablecer`**: enlace de un solo uso por correo (mismo mensaje exista o no la cuenta)
  y reglas de la contraseña nueva. Si la cuenta estaba bloqueada, la contraseña se guarda pero la cuenta sigue
  bloqueada hasta que la desbloquee el Oficial de seguridad, y la pantalla lo dice claro.
- **`/sso/nueva-clave`**: cambio obligatorio después del doble factor cuando la contraseña es temporal (primera
  contraseña o reinicio). La nueva no puede contener el número de documento.

#### Ciclo de la contraseña
| Momento | Qué pasa |
|---|---|
| Alta | La política del tipo de usuario dice cómo es la **primera contraseña**: el **número de documento** de la persona (para empresas, el del representante, no el RUC; vence en 72 h) o un **enlace al correo** para que la cree ella misma (vence en 24 h). Con el documento, el **doble factor es obligatorio** siempre, porque el documento no es secreto. |
| Primer ingreso | Usuario y primera contraseña → doble factor → cambio obligatorio → recién entra al portal. |
| Olvido | La persona pide un enlace en `/sso/recuperar`; no se revela si la cuenta existe. |
| Reinicio por el administrador | Desde el menú ⋮ del usuario: según la política, vuelve al número de documento con cambio obligatorio o envía un enlace nuevo. En los dos casos cierra sus sesiones. |
| Bloqueo | A los intentos fallidos de la política. Se desbloquea desde el menú ⋮ (solo el Oficial de seguridad). |

La regla del doble factor con documento se cumple en tres lugares: en el editor de políticas (al elegir el documento,
Opcional queda bloqueado y se explica por qué), en la capa de datos (una publicación que lo salte se rechaza y queda en
la bitácora) y en el ingreso. Las políticas guardadas antes de la regla pasan solas a una versión nueva con doble
factor obligatorio, firmada por Sistema.
- **`/sso/authorize`**: endpoint de autorización OIDC con pantalla de carga. Revisa aplicativo, dirección de retorno
  exacta, PKCE S256 y sesión. Errores en español sin redirección abierta.
- **Cerrar sesión en todo**: la confirmación sale en el menú de la cuenta. Cierra la sesión del idp, avisa a los
  aplicativos (lista de anulaciones) y vuelve al ingreso con el resumen. `/sso/salir` es el endpoint de cierre que
  usan los aplicativos.

### Portal
- **Tus sistemas** (`/sistemas`): la primera pantalla después de ingresar. Las tarjetas van al centro y se acomodan
  según cuántas sean; al pie, un dibujo del comedor escolar hecho en SVG (no descarga fotos ni videos). El cielo
  cambia con la hora: amanecer, día con sol y aves, atardecer, noche con luna y madrugada, con estrellas fugaces. Para ver
  otro momento sin esperar la hora: `/sistemas?cielo=noche` (o `madrugada`, `amanecer`, `dia`, `atardecer`).
  Los niños llevan trajes de la sierra, Cusco, la selva, la costa norte y Puno. Al tocar tres veces una nube, llueve y abren
  sus paraguas; el sol sonríe, la luna suelta estrellas fugaces y cada niño saluda. Muestra los sistemas de la persona con sus
  perfiles en cada uno; la consola de seguridad es uno más. También dice cuándo y desde dónde fue su ingreso anterior.
  Solo salen los activos: uno desactivado no se muestra hasta que se vuelva a activar. El que se usa solo en el celular
  se ve, pero no se abre.
  Al entrar, los niños levantan la mano una vez. Cada dos minutos y medio pasa una visita, nunca dos a la vez: una llama por
  la colina o un colibrí que llega a la flor (de noche y con lluvia, solo la llama). Para verlas sin esperar:
  `/sistemas?visita=llama` o `colibri`.
- **Fechas especiales**: el dibujo cambia solo, también en el fondo de la consola. Las fechas están en
  `shared/escena/data/fiestas.data.ts`. Para ver una antes: `/sistemas?fiesta=navidad` (o `maestro`, `patrias`, `ninguna`).

  | Fiesta | Cuándo | Qué cambia |
  |---|---|---|
  | Día del Maestro | 1 al 7 de julio | Llega la maestra y le dan flores |
  | Fiestas Patrias | 15 al 31 de julio | Banderines y escarapelas |
  | Navidad | 8 al 26 de diciembre | Chocolate, panetón, luces y árbol con adornos |

- **Elegir perfil** (`/perfil?sistema=…`): el perfil va con el sistema. Se pide recién al entrar a uno y solo si la
  persona tiene varios en él. Para cambiar de perfil o de sistema se vuelve a Sistemas, desde la barra superior.
- **Solicitar acceso** (`/solicitudes`): quien ya tiene cuenta pide un perfil (aplicativo, perfil, ámbito y para qué)
  y ve el estado de sus pedidos; puede cancelar los pendientes. Desde Sin perfil en un aplicativo se llega aquí.
- **Mi cuenta**: dos tarjetas a la misma altura, **Tus datos personales** (nombre, documento, sexo, edad, nacimiento
  y celular; para corregirlos se pide al responsable) y **Tu cuenta** (usuario, correo, tipo, unidad, cargo,
  modalidad y segundo factor). Debajo, cambio de contraseña en dos pasos (anula las otras sesiones), sesiones propias
  e historial.
- **Avisos de sesión**: franja tu sesión está por cerrarse con Seguir conectado, y cierre por inactividad o por duración.
- **Una sola sesión / una sola ventana**: un ingreso nuevo anula la sesión anterior y avisa; si abres otra pestaña,
  la anterior queda en pausa (BroadcastChannel).
- **Buscador rápido** de páginas en la cabecera (⌘K / Ctrl K).

### Aplicativos cliente de ejemplo (`/app/...`)
SGI-PAE · Operación, Portal de proveedores, Comités de compra y los que registres. Cada uno guarda su estado aparte
(como otro dominio). Quien llega directo, sin pasar por Sistemas, elige su perfil en el mismo aplicativo.
- **Mi trabajo**: los módulos, opciones y acciones del aplicativo (leídos del seg-api). Cada acción llama a
  `/autorizacion/decidir` y muestra Permitido o Denegado con los pasos; si otro perfil suyo la permite, ofrece entrar con ese.
- **Cómo entraste**: los 6 pasos de OIDC con PKCE (PKCE y state, redirección, código, canje con `code_verifier`,
  validación con el JWKS en caché, permisos) y el `id_token`. Hay salida local y salida global.

### Motor de reglas (otro sistema)
Es un proyecto aparte (`motor-reglas-propuesta`, en http://localhost:4321) y entra por este ingreso único como cualquier
sistema: aparece en **Sistemas**, con los perfiles Editor, Aprobador y Consulta. Para verlo hay que tener los dos levantados.
Lucía entra como Aprobadora y Martín como Editor.
- Usa el mismo OIDC con PKCE que los aplicativos de ejemplo: va a `/sso/authorize` y vuelve con el código.
- Como no hay servidor, el canje del código, el JWKS y los permisos se piden por `/sso/puente`, una página sin pantalla que
  solo responde a los sistemas registrados y activos. En producción son llamadas HTTP al idp y al seg-api.
- Un sistema externo se registra en Aplicativos con su dirección; en local se acepta `http://localhost`.

### Consola de seguridad (`/admin`)
El menú sigue los **dominios** del sistema. El núcleo es el **gobierno de acceso**: quién puede hacer qué, dónde y
hasta cuándo. Los números (1 a 7) marcan el orden de puesta en marcha y van en orden de arriba abajo.

| Grupo del menú (dominio) | Pantallas | Pregunta que responde | Quién lo ve |
|---|---|---|---|
| Consola | Resumen (la pantalla inicial de la consola) | ¿En qué paso vamos y qué requiere atención? | Oficial, administrador y responsable |
| Organización | Unidades (1), Catálogos generales (2) | ¿Cómo está organizada la institución y qué listas usan los formularios? | Oficial y administrador |
| Catálogo de sistemas | Aplicativos (3), con sus conexiones | ¿Qué sistemas hay y qué se puede hacer en cada uno? | Oficial y administrador |
| Autenticación | Políticas de ingreso, Sesiones activas | ¿Cómo ingresa cada tipo de usuario y quién está dentro ahora? | Oficial (publica políticas) y administrador |
| Identidades | Responsables (4), Usuarios (5) | ¿Quién es quién y en qué unidad trabaja? | Oficial y administrador; el responsable ve los usuarios de su unidad |
| Gobierno de acceso | Accesos (6), con los perfiles por cargo y los reemplazos; Por aprobar (7), con la revisión periódica | ¿Quién puede hacer qué, dónde y hasta cuándo? | Oficial y administrador; el responsable, lo de su unidad |
| Auditoría y notificaciones | Bitácora, Reportes de auditoría, Notificaciones | ¿Qué pasó, quién lo hizo y a quién se avisa? | Oficial y administrador; el responsable, bitácora y reportes de su unidad |
| Mi espacio | Solicitar acceso, Mi cuenta | ¿Qué pedí y cómo está mi cuenta? | Todo usuario |

En el celular el menú lateral se abre con el botón de hamburguesa y abajo queda una barra con Resumen, Sistemas,
Pedir acceso y Cuenta. En tableta y escritorio el menú queda fijo a la izquierda.

Las reglas de negocio de cada sistema quedan fuera de esta consola.
- **Unidades**: catálogo de unidades (sede, oficinas de la sede, UT, comités CGC y empresas), con de qué unidad depende cada una (las UT y
  las empresas no dependen de ninguna), abreviatura, ubicación, personas y responsable. Crear, editar y desactivar (no
  se puede cambiar el nombre ni el tipo de una unidad en uso). Los nombres se escriben y se listan en mayúscula. La
  **abreviatura** (UT-AMA, CGC-AMA1) y el **código** se sugieren libres según el tipo (UT-22, CGC-01-3, PRV-4512,
  SC-LOG); si se escribe uno que ya existe, se avisa al instante y se ofrece uno libre. La **ubicación** es
  departamento › provincia › distrito en cascada y opcional: puede quedar solo en el departamento. Departamentos y
  provincias están completos; los distritos, para Amazonas, Lambayeque, Lima, Callao y cada provincia capital (en las
  demás se escriben). En producción sale del ubigeo del INEI.
  **Tipos de unidad**: además de los del sistema, se pueden agregar tipos (desde la caja Otro tipo de unidad o en
  Unidades › Tipos de unidad), marcando si dependen de otro tipo, si su gente es de fuera del PAE, su ícono y el inicio
  de sus códigos. Se editan, y se eliminan si ninguna unidad los usa.
- **Catálogos generales**: una lista a la izquierda con buscador y, al lado, el catálogo elegido; así entran los que
  hagan falta (en el celular se elige en un selector). Se busca por el catálogo o por una de sus opciones.
  Hay tres: **tipos de usuario**, **tipos de documento** y **modalidades de trabajo**, y todos se manejan igual.
  Un tipo de usuario nuevo empieza con la política y los perfiles de otro que se elige al agregarlo (nunca los de la
  consola) y solo lo cambia el Oficial de seguridad. Un tipo de documento nuevo acepta de 4 a 15 letras o números.
  Lo desactivado ya no se ofrece; quien lo tiene lo conserva.
  Agregar con vista de cómo se guardará (sin espacios de más y con mayúscula inicial), renombrar en la misma fila
  (Enter guarda, Esc cancela) y activar o desactivar; nunca se borra, porque hay personas que lo usan (se ve cuántas).
  Los repetidos se avisan al escribir y se vuelven a revisar en la capa de datos. También se puede agregar un valor
  nuevo desde el mismo selector del formulario.
- **Accesos**: cada acceso en una fila con **persona, cargo, perfil, sistema, ámbito, vigencia y origen**
  (carga inicial, asignación directa, por cargo, por grupo, por solicitud o delegación temporal). Pestañas de vigentes,
  por vencer en 15 días y vencidos. Renovar 30, 90 o 365 días, quitar la fecha de fin, quitar el acceso. **Dar acceso** en 3 pasos: aplicativo y
  perfil → a quién (un grupo por tipo y unidades, varias personas o una) → ámbito, vencimiento y motivo, con vista previa
  de cuántos lo recibirán. Desde la ficha de un usuario llega con la persona elegida (solo dos preguntas) y, al
  confirmar, vuelve a su ficha. Un grupo puede seguir dándose solo a quienes se registren después. Los perfiles privilegiados
  no se dan en bloque.
- **Resumen**: cifras y lo que requiere atención (solicitudes por decidir, altas por aprobar, bloqueadas, inactivas, secretos por rotar).
- **Perfiles por cargo**: se elige un cargo (o se escribe uno nuevo) y se le agregan perfiles con su ámbito (la unidad
  de cada persona o una fija). Quien llegue con ese cargo los recibe solo al registrarse; se puede dar ya a quienes lo
  tienen, con vista previa de a quiénes les llega y a quiénes no (y por qué). Dejar de dar o quitar a todos.
- **Delegaciones temporales**: cuando alguien sale de vacaciones o licencia, presta sus accesos a otra persona hasta
  una fecha (7, 15, 30 días o la que se elija, máximo 90). Muestra por cada acceso si se presta, si ya lo tiene o por
  qué no. Vence solo; si al titular le quitan el acceso, también se le quita a quien lo reemplaza. Se avisa a los dos.
- **Notificaciones**: qué avisa el sistema (solicitudes, altas por aprobar, revisiones y delegaciones), a quién y por dónde: en el sistema (la campana) o por correo. Los códigos de ingreso y los avisos de
  bloqueo salen siempre por correo.
- **Por aprobar**: accesos pedidos, altas por aprobar e historial. La lista, el detalle y la confirmación dicen el
  **sistema**, los **módulos**, el perfil, el ámbito y qué podrá hacer en cada opción. El oficial ve las de todos los
  sistemas y unidades; el responsable de una unidad, solo las de la suya. El resto no entra a la consola: solo pide. Aprobar da el perfil al instante; rechazar pide motivo.
  Separación de funciones: ni quien pide ni quien recibe el acceso pueden aprobarlo. El responsable solo decide los de su unidad. Cuando no
  queda nada por aprobar, en lugar de la lista vacía sale un niño contento.
- **Responsables**: primero se elige la **unidad** y después solo aparecen las personas que trabajan en ella (un
  responsable solo administra su propia unidad). Si la persona no está, se la **registra desde el mismo buscador** y, al
  crear su cuenta, se vuelve con ella ya elegida. Lo mismo en Dar acceso a una persona. Se nombra con lo que puede hacer
  (crear usuarios con aprobación, suspender, dar de baja, cerrar sesiones, dar accesos), los tipos de usuario, los
  aplicativos y **los perfiles exactos** que puede dar, siempre con el ámbito de su unidad y nunca perfiles de seguridad.
- **Usuarios**: tabla con filtros por estado y tipo, búsqueda, orden mayor a menor, paginación, menú ⋮ (con Dar acceso)
  y clic derecho. Alta, **importación CSV** con validación por fila, **aprobación** de altas pedidas por responsables,
  suspensión, reactivación, baja, desbloqueo, cierre de sesiones, accesos y **nombrar responsable de accesos** (administración
  delegada con límites). **Datos de la persona** en el alta y en Editar datos: nombres, apellido paterno y materno
  (sin espacios de más y con mayúscula inicial), tipo y número de documento (DNI de 8 cifras, carné de extranjería o CPP de 9,
  pasaporte de 6 a 12 letras o números; el repetido se avisa al escribir), sexo, fecha de nacimiento (entre 18 y 90 años), celular de 9 cifras que
  empieza con 9 (se quita el +51 al pegar) y, para el personal, **modalidad de trabajo**. Al
  pegar con guiones o espacios se limpian sin perder cifras. Menú ⋮ con **Desbloquear**, **Reiniciar contraseña** y
  **Editar datos** (si cambia el correo, se avisa al anterior y al nuevo). La **importación CSV** acepta
  `fecha_nacimiento` en dd/mm/aaaa (como sale de Excel) y el celular con +51; cada fila con error dice cuál y por qué.
  El alta empieza por el **documento**: si la persona ya tiene cuenta se muestra la suya (ver, dar acceso o reactivar) y
  no se registra otra; si no, se abre el resto del formulario. Con un DNI y la conexión Consulta de RENIEC activa
  (Aplicativos, Conexiones), los nombres, el sexo y la fecha de nacimiento llegan solos (respuesta de ejemplo).
  El alta **solo crea la cuenta**: los accesos se dan después, en el paso 6 (Accesos), y al
  confirmar se llega a su ficha con el botón Dar acceso. El usuario y el correo **no se llenan solos**: se sugiere uno
  libre y se usa con un toque. El usuario sigue la regla del PAE: inicial del nombre y primer apellido (`rquispe`); si
  ya existe, se agrega la inicial del segundo nombre o, si no tiene, la segunda letra del primero (`requispe`,
  `roquispe`); luego la inicial del segundo apellido y al final un número. El correo sugerido al personal interno es
  `usuario@pae.gob.pe`; a los externos no se les sugiere correo. En el alta, la unidad que no existe se crea sin perder lo escrito, y se ve qué
  accesos le llegarán solos por su grupo. La **ficha** dice en palabras simples lo que puede usar (con Dar acceso y
  sugerencias de aplicativos que aún no tiene), cómo ingresa, dónde tiene sesión abierta, lo último que pasó y su
  actividad de 30 días. Los perfiles de la consola (permisos altos) se dan solo desde la ficha, uno por uno.
- **Revisión de accesos**: cada cierto tiempo, cada responsable confirma si su gente aún necesita sus accesos
  (Mantener o Quitar, con sugerencias). Quitar es inmediato; al cerrar, lo no revisado se mantiene o se quita según se
  eligió. Resultado descargable.
- **Políticas de ingreso**: una tarjeta por tipo de usuario. Dentro están sus usuarios, los perfiles que puede recibir y
  su política. Solo el Oficial de seguridad publica. **Historial de versiones** con lo que cambió en cada una, ver cómo
  quedó, **comparar dos versiones** campo por campo y **restaurar** valores anteriores (se publica como versión nueva).
  Desde la ficha del usuario se abre la política que le toca.
- **Sesiones activas**: quién está en línea, inactivo o sin señal; anular una sesión o todas las de una persona.
- **Aplicativos**: registrar un **aplicativo nuevo con un asistente de 3 pasos** en una sola confirmación:
  datos y direcciones, estructura (módulos, opciones y acciones; se puede copiar de otro aplicativo) y perfiles con
  sus permisos. Una opción puede tener subopciones en varios niveles; si no tiene acciones, el permiso es entrar a ella. Detalle por aplicativo con pestañas: resumen, estructura en árbol, perfiles y permisos (matriz),
  personas, probar permiso y conexiones. Editar datos y dar de baja: el aplicativo
  de baja sale en rojo y ya no recibe módulos, perfiles ni accesos, pero sus datos se siguen editando.
  **Conexiones entre sistemas**, en la pestaña Conexiones de cada aplicativo: crear, editar, probar, cambiar la clave (API key) y desactivar. Si una falla, sale en
  rojo con el motivo y en el Resumen. La llave con la que se firman los ingresos es interna y no tiene pantalla.
  Los selectores buscan mientras escribes y dejan **crear** lo que no está en la lista. Campos obligatorios con `*` rojo.
  **Validación en vivo**: los duplicados (nombre, código, abreviatura, usuario, correo) se avisan mientras se escribe,
  con una alternativa libre. Mientras falte algo el botón queda apagado y dice qué falta. Toda acción se vuelve a revisar
  en la capa de datos, así que quitar el `disabled` desde el navegador no sirve. En toda la consola la estructura se
  llama siempre **unidad**.
- **Bitácora**: ingreso, salida, fallido, bloqueo, desbloqueo, anulación y cambios de administración. Solo se agrega.
  Comprueba que **ningún código de doble factor** aparezca. Exportación CSV.
- **Reportes de auditoría**: accesos vigentes, cuentas privilegiadas, cuentas inactivas, fallidos y bloqueos, cambios
  de accesos, accesos negados, solicitudes y responsables vigentes. Periodo (7, 30, 90 días o todo) y exportación CSV
  (cada exportación queda en la bitácora; se neutralizan fórmulas en las celdas).

Los campos de texto largo (motivo, justificación, sustento) tienen **contador** (mínimo y máximo) y un botón de
**sugerencias** que escribe un texto frecuente en el campo (cada toque trae otro; se puede deshacer; simulado, sin IA
real). Los términos difíciles (ámbito, tipo de usuario, acceso, responsable…) tienen un **?** con una explicación corta.
Mientras algo carga se ve el **logo con tres órbitas** (rojo, verde y azul) al centro de la pantalla, en cualquier
tamaño. Las tarjetas que van lado a lado siempre terminan a la misma altura. Detrás de las tarjetas de la consola hay un
**fondo suave** con el mismo cielo según la hora y tres escenas que se turnan: el desayuno, la llegada al colegio y la clase.

**Selectores y fechas**: todos los selectores tienen buscador, se abren por encima del resto sin montarse ni salirse
de la pantalla (también en el celular) y, donde tiene sentido, dejan agregar lo que no está. Las fechas usan un
**calendario propio**: se escribe dd/mm/aaaa o se elige en vistas de días, meses y años (para la fecha de nacimiento
abre en años), con límites de mínimo y máximo. Las horas se muestran en formato de 24 h.

**Pruebas hechas** (a mano, en el navegador): celular 390 px, tableta 820 px y escritorio 1440 px sin desborde
horizontal; importación de 503 filas (500 válidas, 3 errores bien explicados); triple clic que crea un solo usuario;
saltarse el botón apagado desde F12 (lo rechaza la capa de datos); bloqueo, recuperación y desbloqueo; primera
contraseña con documento hasta entrar al portal.

Toda acción pasa por una **pantalla de confirmación** con lo que va a pasar y, cuando corresponde, el motivo.
**Activar y desactivar** un aplicativo, una conexión, una unidad, un tipo de usuario o una opción de catálogo siempre pide
el motivo, con sugerencias según el caso (textos preparados). El motivo queda en la bitácora y la capa de datos lo vuelve a exigir.
Los identificadores de la URL son **referencias opacas** que solo valen en la pestaña: si se alteran, se niega y
queda en la bitácora.

## Requisitos cubiertos

| Requisito | Dónde se ve |
|---|---|
| **RQ-AUT-01** Ingreso único según el tipo de usuario | Ingreso, lanzador y aplicativos `/app/...` sin volver a escribir la contraseña |
| **RQ-AUT-02** Doble factor según la política | Verificación por correo o TOTP; Jorge (CGC) sin doble factor obligatorio |
| **RQ-AUT-03** Perfil del sistema de seguridad exige app autenticadora | Lucía y Martín; al dar un perfil privilegiado se marca `exigeAutenticador` |
| **RQ-AUT-04** Contraseña con algoritmo adaptativo y sal | PBKDF2-SHA512, 100 000 iteraciones, sal de 128 bits (WebCrypto) |
| **RQ-AUT-05** Bloqueo por intentos fallidos | Intentos de la política, correo de aviso, desbloqueo solo del oficial |
| **RQ-AUT-06** Políticas parametrizables con versión y sustento | Políticas de ingreso: política con diferencias, impacto e historial |
| **RQ-AUT-07** Inactividad y suspensión | Cierre por inactividad, aviso previo, suspensión manual y por días sin ingreso |
| **RQ-AUT-08** Cuentas de servicio con rotación | Aplicativos, pestaña Conexiones: cambio de clave (solo se guarda la huella) y prueba |
| **RQ-AUT-09** Credencial sin señal, anulable | Sesión de Raúl en campo: anulación pendiente hasta reconectar |
| **RQ-AUT-10** Credencial sin perfiles ni documento | Mi credencial: solo sub, tipo_usuario, amr, name, exp; permisos en `/autorizacion/mi-contexto` |
| **RQ-AUT-11** Directorio institucional (LDAPS) | Opcional, solo personal interno, **por confirmar con la UTI (P-42)**; simulación de caída en `/demo` (ruta oculta, fuera del menú) |
| **RQ-IDE-05** Suspender y reactivar | Identidades: suspender (administrador o responsable) y reactivar (solo oficial) |

## Qué es simulado

- **idp** (quién eres) y **seg-api** (qué puedes) son servicios en el navegador. En producción, la consola sería el
  cliente `seg-web` y la API estaría en el servidor.
- Las credenciales son JWT **firmados de verdad** con ES256 (WebCrypto) y se validan con un JWKS simulado.
  PKCE S256 y TOTP también son reales.
- El correo es un **buzón simulado** y el teléfono una **app autenticadora simulada**.
- El reloj se puede adelantar para ver vencimientos.
- Fuera de alcance: Clave SOL, ID Gob.pe, RENIEC, SUNAT y autorregistro.
- Los colores (verde y naranja) están en `src/styles/tema.css` (`--color-marca-*`, `--color-acento-*`) para cambiarlos
  por los colores oficiales del PAE.

## Estructura

Cada módulo es una carpeta de `src/app/features` con todo lo suyo adentro: pantallas, piezas, modelos, servicios y
datos. Para trabajar en Usuarios basta abrir `features/usuarios`.

```
src/
  app/
    core/        lo que usa todo el sistema y no es de ningún módulo
                 (almacenamiento, estado, bitácora, cripto, correo y avisos, navegación, reloj)
    shared/      piezas de pantalla reutilizables (ui/), el dibujo del cielo y los escolares (escena/) y utilidades (utils/)
    layout/      el marco de la consola: menú, cabecera, buscador de páginas, barra del celular y fondo
    features/    un módulo por carpeta
    app.routes.ts              rutas generales
    administracion.routes.ts   rutas de la consola (/admin)
  styles/        estilos por tema (botones, formularios, escena…); los colores, en tema.css
```

| Módulo (`features/`) | Qué tiene |
|---|---|
| `autenticacion` | Ingreso, doble factor, recuperar y cambiar la contraseña, autorización OIDC y salida |
| `sistemas` | Tus sistemas, con el comedor al pie, y elegir perfil |
| `portal` | Mi cuenta, acceso denegado y salida |
| `app-cliente` | Los aplicativos de ejemplo y su cliente OIDC |
| `panel` | El Resumen de la consola |
| `unidades` | Unidades, tipos de unidad y ubigeo |
| `catalogos` | Catálogos generales |
| `politicas` | Tipos de usuario y su política de ingreso, con sus versiones |
| `aplicativos` | Aplicativos, estructura, perfiles y conexiones |
| `usuarios` | Lista, alta, edición, importación y ficha |
| `responsables` | Responsables de accesos y sus límites |
| `accesos` | Lista de accesos, Dar acceso, accesos automáticos y perfiles por cargo |
| `reemplazos` | Delegaciones temporales |
| `solicitudes` | Solicitar acceso y Por aprobar |
| `revisiones` | Revisión periódica de accesos |
| `sesiones` | Sesiones activas, vigilante de la sesión y avisos de cierre |
| `permisos` | Qué puede hacer cada persona (lo que sería el seg-api) y el guard de rutas |
| `confirmaciones` | La pantalla de confirmación por la que pasa toda acción |
| `bitacora`, `reportes`, `avisos` | Auditoría y notificaciones |
| `demo` | Herramientas del prototipo (ruta oculta `/demo`) |

Dentro de un módulo:

```
features/usuarios/
  pages/         una carpeta por pantalla; lo que solo usa esa pantalla va en su misma carpeta
  components/    piezas que usan dos o más pantallas
  models/        tipos e interfaces (*.model.ts)
  services/      lógica y datos (*.service.ts)
  data/          listas fijas (*.data.ts) y datos de ejemplo (*.semilla.ts)
  utils/         funciones puras (*.util.ts)
  usuarios.routes.ts
```

**Reglas del código**
- Un componente por archivo, con su plantilla en un `.html` al lado (las muy cortas van en el mismo archivo). Todos son
  standalone y `OnPush`.
- Estado con signals (`signal`, `computed`, `linkedSignal`), `input()` y `output()`, e `inject()` en lugar del constructor.
  Las pantallas grandes tienen su propio `*.store.ts`, que nace y muere con la pantalla.
- TypeScript estricto y sin `any`. Los tipos van en `models/`, no mezclados con la lógica.
- `core` y `shared` no dependen de los módulos; solo `core/estado` usa sus tipos para describir lo que se guarda.
- Cada pantalla se carga recién cuando se abre (`loadComponent` y `loadChildren`).
- Importaciones con alias: `@core`, `@shared`, `@layout` y `@features`. Dentro del mismo módulo, rutas relativas.
- Lo que cambia datos se valida dos veces: en el formulario, mientras se escribe, y en el servicio.
- Los dibujos (cielo, comedor y fondo) se animan solo con `transform` y `opacity`, para que no pesen en computadoras
  modestas. En la consola solo existe la escena que se está viendo.
- Formato con Prettier: `npm run format`.

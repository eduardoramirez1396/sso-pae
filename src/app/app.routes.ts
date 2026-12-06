import { Routes } from '@angular/router';
import { Marco } from './ui/marco';
import { conPermiso, conSesion } from './nucleo/vigilante';
import { Autorizar, Ingreso, NuevaClave, Recuperar, Restablecer, Salir, Verificacion } from './paginas/sso/sso';
import { AccesoDenegado, Cuenta, DemoPagina, SalirPortal } from './paginas/portal/portal';
import { ElegirPerfil, Sistemas } from './paginas/portal/sistemas';
import { Aplicativo, AplicativoCallback } from './paginas/apps/apps';
import { Confirmar } from './paginas/admin/confirmar';
import { Delegar, IdentidadDetalle, IdentidadEditar, IdentidadNueva, Identidades, IdentidadesImportar, Organizadores } from './paginas/admin/identidades';
import { BitacoraPagina, PoliticaEditor, Resumen, Sesiones } from './paginas/admin/consola';
import { AplicativoDetalle, AplicativoFormulario, AplicativosPagina } from './paginas/admin/aplicativos';
import { ConexionFormulario } from './paginas/admin/conexiones';
import { MisSolicitudes, SolicitudDetalle, SolicitudesPagina } from './paginas/admin/solicitudes';
import { ReportesPagina } from './paginas/admin/reportes';
import { TiposUnidadPagina, UnidadesPagina, UnidadFormulario } from './paginas/admin/unidades';
import { AccesosPagina, AutomaticosPagina, DarAcceso } from './paginas/admin/accesos';
import { RevisionDetalle, RevisionesPagina, RevisionNueva } from './paginas/admin/revisiones';
import { CatalogosPagina } from './paginas/admin/catalogos';
import { AvisosPagina, PerfilesCargoPagina, ReemplazosPagina } from './paginas/admin/gobierno';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'sistemas' },

  // Ingreso único (idp)
  { path: 'sso/ingreso', component: Ingreso, title: 'Ingresar · SGI-PAE' },
  { path: 'sso/verificacion', component: Verificacion, title: 'Segundo factor · SGI-PAE' },
  { path: 'sso/recuperar', component: Recuperar, title: 'Recuperar acceso · SGI-PAE' },
  { path: 'sso/restablecer', component: Restablecer, title: 'Nueva contraseña · SGI-PAE' },
  { path: 'sso/nueva-clave', component: NuevaClave, title: 'Crea tu contraseña · SGI-PAE' },
  { path: 'sso/authorize', component: Autorizar, title: 'Conectando · SGI-PAE' },
  { path: 'sso/salir', component: Salir, title: 'Cerrar sesión · SGI-PAE' },
  { path: 'demo', component: DemoPagina, title: 'Herramientas de la demo · SGI-PAE' },

  // Después de ingresar: primero el sistema y, si tiene varios perfiles en él, con cuál entrar
  { path: 'sistemas', component: Sistemas, canActivate: [conSesion], title: 'Tus sistemas · SGI-PAE' },
  { path: 'perfil', component: ElegirPerfil, canActivate: [conSesion], title: 'Elige tu perfil · SGI-PAE' },

  // Aplicativos cliente de ejemplo (otro dominio)
  { path: 'app/:clientId', component: Aplicativo },
  { path: 'app/:clientId/callback', component: AplicativoCallback },

  // Portal y consola
  {
    path: '',
    component: Marco,
    canActivate: [conSesion],
    children: [
      { path: 'cuenta', component: Cuenta },
      { path: 'solicitudes', component: MisSolicitudes },
      { path: 'cuenta/confirmar/:accion/:ref', component: Confirmar },
      { path: 'acceso-denegado', component: AccesoDenegado },
      { path: 'salir', component: SalirPortal },
      { path: 'admin', component: Resumen, canActivate: [conPermiso('consola')] },
      { path: 'admin/identidades', component: Identidades, canActivate: [conPermiso('identidades.ver')] },
      { path: 'admin/identidades/nueva', component: IdentidadNueva, canActivate: [conPermiso('identidades.crear')] },
      { path: 'admin/identidades/importar', component: IdentidadesImportar, canActivate: [conPermiso('identidades.importar')] },
      { path: 'admin/identidades/:ref', component: IdentidadDetalle, canActivate: [conPermiso('identidades.ver')] },
      { path: 'admin/identidades/:ref/delegar', component: Delegar, canActivate: [conPermiso('delegaciones')] },
      { path: 'admin/identidades/:ref/editar', component: IdentidadEditar, canActivate: [conPermiso('identidades.editar')] },
      { path: 'admin/organizadores', component: Organizadores, canActivate: [conPermiso('delegaciones')] },
      { path: 'admin/sesiones', component: Sesiones, canActivate: [conPermiso('sesiones')] },
      { path: 'admin/aplicativos', component: AplicativosPagina, canActivate: [conPermiso('aplicativos')] },
      { path: 'admin/aplicativos/nuevo', component: AplicativoFormulario, canActivate: [conPermiso('aplicativos')] },
      { path: 'admin/aplicativos/conexiones/nueva', component: ConexionFormulario, canActivate: [conPermiso('cuentas')] },
      { path: 'admin/aplicativos/conexiones/:ref', component: ConexionFormulario, canActivate: [conPermiso('cuentas')] },
      { path: 'admin/aplicativos/:ref', component: AplicativoDetalle, canActivate: [conPermiso('aplicativos')] },
      { path: 'admin/aplicativos/:ref/editar', component: AplicativoFormulario, canActivate: [conPermiso('aplicativos')] },
      { path: 'admin/solicitudes', component: SolicitudesPagina, canActivate: [conPermiso('solicitudes')] },
      { path: 'admin/solicitudes/:ref', component: SolicitudDetalle, canActivate: [conPermiso('solicitudes')] },
      { path: 'admin/revisiones', component: RevisionesPagina, canActivate: [conPermiso('revisiones.revisar')] },
      { path: 'admin/revisiones/nueva', component: RevisionNueva, canActivate: [conPermiso('revisiones')] },
      { path: 'admin/revisiones/:ref', component: RevisionDetalle, canActivate: [conPermiso('revisiones.revisar')] },
      { path: 'admin/bitacora', component: BitacoraPagina, canActivate: [conPermiso('bitacora')] },
      { path: 'admin/reportes', component: ReportesPagina, canActivate: [conPermiso('reportes')] },
      { path: 'admin/unidades', component: UnidadesPagina, canActivate: [conPermiso('unidades')] },
      { path: 'admin/unidades/nueva', component: UnidadFormulario, canActivate: [conPermiso('unidades')] },
      { path: 'admin/unidades/tipos', component: TiposUnidadPagina, canActivate: [conPermiso('unidades')] },
      { path: 'admin/unidades/:ref', component: UnidadFormulario, canActivate: [conPermiso('unidades')] },
      { path: 'admin/accesos', component: AccesosPagina, canActivate: [conPermiso('accesos.asignar')] },
      { path: 'admin/accesos/dar', component: DarAcceso, canActivate: [conPermiso('accesos.asignar')] },
      { path: 'admin/accesos/automaticos', component: AutomaticosPagina, canActivate: [conPermiso('accesos.asignar')] },
      { path: 'admin/accesos/cargo', component: PerfilesCargoPagina, canActivate: [conPermiso('perfiles')] },
      { path: 'admin/accesos/reemplazos', component: ReemplazosPagina, canActivate: [conPermiso('reemplazos')] },
      // Rutas de antes: los perfiles viven en cada sistema; el resto, dentro de Accesos.
      { path: 'admin/perfiles', redirectTo: 'admin/aplicativos' },
      { path: 'admin/perfiles-cargo', redirectTo: 'admin/accesos/cargo' },
      { path: 'admin/delegaciones', redirectTo: 'admin/accesos/reemplazos' },
      { path: 'admin/restricciones', redirectTo: 'admin' },
      { path: 'admin/notificaciones', component: AvisosPagina, canActivate: [conPermiso('notificaciones')] },
      { path: 'admin/catalogos', component: CatalogosPagina, canActivate: [conPermiso('catalogos')] },
      { path: 'admin/catalogos/usuario/:tipo', component: PoliticaEditor, canActivate: [conPermiso('politicas.ver')] },
      // Las políticas de ingreso ahora están en cada tipo de usuario.
      { path: 'admin/politicas', redirectTo: 'admin/catalogos' },
      { path: 'admin/politicas/:tipo', redirectTo: 'admin/catalogos/usuario/:tipo' },
      { path: 'admin/confirmar/:accion/:ref', component: Confirmar, canActivate: [conPermiso('consola')] },
    ],
  },
  { path: '**', redirectTo: 'sistemas' },
];

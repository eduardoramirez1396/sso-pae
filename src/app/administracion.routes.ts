import { Routes } from '@angular/router';
import { conPermiso } from '@features/permisos/guards/con-permiso.guard';

export const RUTAS_ADMINISTRACION: Routes = [
  {
    path: '',
    canActivate: [conPermiso('consola')],
    loadComponent: () => import('@features/panel/pages/resumen/resumen').then((m) => m.Resumen),
  },
  { path: 'identidades', loadChildren: () => import('@features/usuarios/usuarios.routes').then((m) => m.RUTAS_USUARIOS) },
  { path: 'aplicativos', loadChildren: () => import('@features/aplicativos/aplicativos.routes').then((m) => m.RUTAS_APLICATIVOS) },
  { path: 'accesos', loadChildren: () => import('@features/accesos/accesos.routes').then((m) => m.RUTAS_ACCESOS) },
  { path: 'unidades', loadChildren: () => import('@features/unidades/unidades.routes').then((m) => m.RUTAS_UNIDADES) },
  { path: 'revisiones', loadChildren: () => import('@features/revisiones/revisiones.routes').then((m) => m.RUTAS_REVISIONES) },
  // Los responsables de accesos ahora se ven y se nombran desde Usuarios.
  {
    path: 'organizadores',
    redirectTo: ({ queryParams }) =>
      `/admin/identidades?filtro=responsable${queryParams['unidad'] ? '&unidad=' + encodeURIComponent(queryParams['unidad']) : ''}`,
  },
  {
    path: 'solicitudes',
    canActivate: [conPermiso('solicitudes')],
    loadComponent: () => import('@features/solicitudes/pages/por-aprobar/por-aprobar').then((m) => m.SolicitudesPagina),
  },
  {
    path: 'solicitudes/:ref',
    canActivate: [conPermiso('solicitudes')],
    loadComponent: () => import('@features/solicitudes/pages/solicitud-detalle/solicitud-detalle').then((m) => m.SolicitudDetalle),
  },
  {
    path: 'sesiones',
    canActivate: [conPermiso('sesiones')],
    loadComponent: () => import('@features/sesiones/pages/sesiones/sesiones').then((m) => m.Sesiones),
  },
  {
    path: 'notificaciones',
    canActivate: [conPermiso('notificaciones')],
    loadComponent: () => import('@features/avisos/pages/avisos-configuracion/avisos-configuracion').then((m) => m.AvisosPagina),
  },
  {
    path: 'catalogos',
    canActivate: [conPermiso('catalogos')],
    loadComponent: () => import('@features/catalogos/pages/catalogos/catalogos').then((m) => m.CatalogosPagina),
  },
  {
    path: 'politicas',
    canActivate: [conPermiso('politicas.ver')],
    loadComponent: () => import('@features/politicas/pages/politicas-lista/politicas-lista').then((m) => m.PoliticasLista),
  },
  {
    path: 'politicas/:tipo',
    canActivate: [conPermiso('politicas.ver')],
    loadComponent: () => import('@features/politicas/pages/politica-editor/politica-editor').then((m) => m.PoliticaEditor),
  },
  { path: 'catalogos/usuario/:tipo', redirectTo: 'politicas/:tipo' },
  {
    path: 'bitacora',
    canActivate: [conPermiso('bitacora')],
    loadComponent: () => import('@features/bitacora/pages/bitacora/bitacora').then((m) => m.BitacoraPagina),
  },
  {
    path: 'reportes',
    canActivate: [conPermiso('reportes')],
    loadComponent: () => import('@features/reportes/pages/reportes/reportes').then((m) => m.ReportesPagina),
  },
  {
    path: 'confirmar/:accion/:ref',
    canActivate: [conPermiso('consola')],
    loadComponent: () => import('@features/confirmaciones/pages/confirmar/confirmar').then((m) => m.Confirmar),
  },
  { path: 'perfiles', redirectTo: 'aplicativos' },
  { path: 'perfiles-cargo', redirectTo: 'accesos/cargo' },
  { path: 'delegaciones', redirectTo: 'accesos/reemplazos' },
  { path: 'restricciones', redirectTo: '' },
];

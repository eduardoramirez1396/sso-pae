import { Routes } from '@angular/router';
import { conPermiso } from '@features/permisos/guards/con-permiso.guard';

export const RUTAS_USUARIOS: Routes = [
  {
    path: '',
    canActivate: [conPermiso('identidades.ver')],
    loadComponent: () => import('./pages/usuarios-lista/usuarios-lista').then((m) => m.Identidades),
  },
  {
    path: 'nueva',
    canActivate: [conPermiso('identidades.crear')],
    loadComponent: () => import('./pages/usuario-nuevo/usuario-nuevo').then((m) => m.IdentidadNueva),
  },
  {
    path: 'importar',
    canActivate: [conPermiso('identidades.importar')],
    loadComponent: () => import('./pages/usuarios-importar/usuarios-importar').then((m) => m.IdentidadesImportar),
  },
  {
    path: ':ref',
    canActivate: [conPermiso('identidades.ver')],
    loadComponent: () => import('./pages/usuario-detalle/usuario-detalle').then((m) => m.IdentidadDetalle),
  },
  {
    path: ':ref/delegar',
    canActivate: [conPermiso('delegaciones')],
    loadComponent: () => import('@features/responsables/pages/delegar/delegar').then((m) => m.Delegar),
  },
  {
    path: ':ref/editar',
    canActivate: [conPermiso('identidades.editar')],
    loadComponent: () => import('./pages/usuario-editar/usuario-editar').then((m) => m.IdentidadEditar),
  },
];

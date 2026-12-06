import { Routes } from '@angular/router';
import { conPermiso } from '@features/permisos/guards/con-permiso.guard';

export const RUTAS_REVISIONES: Routes = [
  {
    path: '',
    canActivate: [conPermiso('revisiones.revisar')],
    loadComponent: () => import('./pages/revisiones-lista/revisiones-lista').then((m) => m.RevisionesPagina),
  },
  {
    path: 'nueva',
    canActivate: [conPermiso('revisiones')],
    loadComponent: () => import('./pages/revision-nueva/revision-nueva').then((m) => m.RevisionNueva),
  },
  {
    path: ':ref',
    canActivate: [conPermiso('revisiones.revisar')],
    loadComponent: () => import('./pages/revision-detalle/revision-detalle').then((m) => m.RevisionDetalle),
  },
];

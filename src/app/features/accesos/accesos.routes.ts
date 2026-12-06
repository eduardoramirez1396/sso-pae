import { Routes } from '@angular/router';
import { conPermiso } from '@features/permisos/guards/con-permiso.guard';

export const RUTAS_ACCESOS: Routes = [
  {
    path: '',
    canActivate: [conPermiso('accesos.asignar')],
    loadComponent: () => import('./pages/accesos-lista/accesos-lista').then((m) => m.AccesosPagina),
  },
  {
    path: 'dar',
    canActivate: [conPermiso('accesos.asignar')],
    loadComponent: () => import('./pages/dar-acceso/dar-acceso').then((m) => m.DarAcceso),
  },
  {
    path: 'automaticos',
    canActivate: [conPermiso('accesos.asignar')],
    loadComponent: () => import('./pages/accesos-automaticos/accesos-automaticos').then((m) => m.AutomaticosPagina),
  },
  {
    path: 'cargo',
    canActivate: [conPermiso('perfiles')],
    loadComponent: () => import('./pages/accesos-por-cargo/accesos-por-cargo').then((m) => m.PerfilesCargoPagina),
  },
  {
    path: 'reemplazos',
    canActivate: [conPermiso('reemplazos')],
    loadComponent: () => import('@features/reemplazos/pages/reemplazos-lista/reemplazos-lista').then((m) => m.ReemplazosPagina),
  },
];

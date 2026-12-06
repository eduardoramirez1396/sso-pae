import { Routes } from '@angular/router';
import { conPermiso } from '@features/permisos/guards/con-permiso.guard';

export const RUTAS_UNIDADES: Routes = [
  {
    path: '',
    canActivate: [conPermiso('unidades')],
    loadComponent: () => import('./pages/unidades-lista/unidades-lista').then((m) => m.UnidadesPagina),
  },
  {
    path: 'nueva',
    canActivate: [conPermiso('unidades')],
    loadComponent: () => import('./pages/unidad-formulario/unidad-formulario').then((m) => m.UnidadFormulario),
  },
  {
    path: 'tipos',
    canActivate: [conPermiso('unidades')],
    loadComponent: () => import('./pages/tipos-unidad/tipos-unidad').then((m) => m.TiposUnidadPagina),
  },
  {
    path: ':ref',
    canActivate: [conPermiso('unidades')],
    loadComponent: () => import('./pages/unidad-formulario/unidad-formulario').then((m) => m.UnidadFormulario),
  },
];

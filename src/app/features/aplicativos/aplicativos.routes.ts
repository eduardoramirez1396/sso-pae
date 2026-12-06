import { Routes } from '@angular/router';
import { conPermiso } from '@features/permisos/guards/con-permiso.guard';

export const RUTAS_APLICATIVOS: Routes = [
  {
    path: '',
    canActivate: [conPermiso('aplicativos')],
    loadComponent: () => import('./pages/aplicativos-lista/aplicativos-lista').then((m) => m.AplicativosPagina),
  },
  {
    path: 'nuevo',
    canActivate: [conPermiso('aplicativos')],
    loadComponent: () => import('./pages/aplicativo-formulario/aplicativo-formulario').then((m) => m.AplicativoFormulario),
  },
  {
    path: 'conexiones/nueva',
    canActivate: [conPermiso('cuentas')],
    loadComponent: () => import('./pages/conexion-formulario/conexion-formulario').then((m) => m.ConexionFormulario),
  },
  {
    path: 'conexiones/:ref',
    canActivate: [conPermiso('cuentas')],
    loadComponent: () => import('./pages/conexion-formulario/conexion-formulario').then((m) => m.ConexionFormulario),
  },
  {
    path: ':ref',
    canActivate: [conPermiso('aplicativos')],
    loadComponent: () => import('./pages/aplicativo-detalle/aplicativo-detalle').then((m) => m.AplicativoDetalle),
  },
  {
    path: ':ref/editar',
    canActivate: [conPermiso('aplicativos')],
    loadComponent: () => import('./pages/aplicativo-formulario/aplicativo-formulario').then((m) => m.AplicativoFormulario),
  },
];

import { Routes } from '@angular/router';

export const RUTAS_PORTAL: Routes = [
  {
    path: 'cuenta',
    loadComponent: () => import('./pages/cuenta/cuenta').then((m) => m.Cuenta),
  },
  {
    path: 'cuenta/confirmar/:accion/:ref',
    loadComponent: () => import('@features/confirmaciones/pages/confirmar/confirmar').then((m) => m.Confirmar),
  },
  {
    path: 'solicitudes',
    loadComponent: () => import('@features/solicitudes/pages/mis-solicitudes/mis-solicitudes').then((m) => m.MisSolicitudes),
  },
  {
    path: 'acceso-denegado',
    loadComponent: () => import('./pages/acceso-denegado/acceso-denegado').then((m) => m.AccesoDenegado),
  },
  {
    path: 'salir',
    loadComponent: () => import('./pages/salir-portal/salir-portal').then((m) => m.SalirPortal),
  },
];

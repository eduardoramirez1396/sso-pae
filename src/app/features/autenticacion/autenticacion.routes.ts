import { Routes } from '@angular/router';

export const RUTAS_AUTENTICACION: Routes = [
  {
    path: 'ingreso',
    title: 'Ingresar · SGI-PAE',
    loadComponent: () => import('./pages/ingreso/ingreso').then((m) => m.Ingreso),
  },
  {
    path: 'verificacion',
    title: 'Segundo factor · SGI-PAE',
    loadComponent: () => import('./pages/verificacion/verificacion').then((m) => m.Verificacion),
  },
  {
    path: 'recuperar',
    title: 'Recuperar acceso · SGI-PAE',
    loadComponent: () => import('./pages/recuperar/recuperar').then((m) => m.Recuperar),
  },
  {
    path: 'restablecer',
    title: 'Nueva contraseña · SGI-PAE',
    loadComponent: () => import('./pages/restablecer/restablecer').then((m) => m.Restablecer),
  },
  {
    path: 'nueva-clave',
    title: 'Crea tu contraseña · SGI-PAE',
    loadComponent: () => import('./pages/nueva-clave/nueva-clave').then((m) => m.NuevaClave),
  },
  {
    path: 'authorize',
    title: 'Conectando · SGI-PAE',
    loadComponent: () => import('./pages/autorizar/autorizar').then((m) => m.Autorizar),
  },
  {
    path: 'puente',
    title: 'Conexión · SGI-PAE',
    loadComponent: () => import('./pages/puente/puente').then((m) => m.Puente),
  },
  {
    path: 'salir',
    title: 'Cerrar sesión · SGI-PAE',
    loadComponent: () => import('./pages/salir/salir').then((m) => m.Salir),
  },
];

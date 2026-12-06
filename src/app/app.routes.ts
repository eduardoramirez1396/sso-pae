import { Routes } from '@angular/router';
import { conSesion } from '@features/sesiones/guards/con-sesion.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'sistemas' },
  { path: 'sso', loadChildren: () => import('@features/autenticacion/autenticacion.routes').then((m) => m.RUTAS_AUTENTICACION) },
  { path: 'app', loadChildren: () => import('@features/app-cliente/app-cliente.routes').then((m) => m.RUTAS_APP_CLIENTE) },
  {
    path: 'demo',
    title: 'Herramientas de la demo · SGI-PAE',
    loadComponent: () => import('@features/demo/pages/demo/demo').then((m) => m.DemoPagina),
  },
  {
    path: 'sistemas',
    title: 'Tus sistemas · SGI-PAE',
    canActivate: [conSesion],
    loadComponent: () => import('@features/sistemas/pages/tus-sistemas/tus-sistemas').then((m) => m.TusSistemas),
  },
  {
    path: 'perfil',
    title: 'Elige tu perfil · SGI-PAE',
    canActivate: [conSesion],
    loadComponent: () => import('@features/sistemas/pages/elegir-perfil/elegir-perfil').then((m) => m.ElegirPerfil),
  },
  {
    path: '',
    canActivate: [conSesion],
    loadComponent: () => import('@layout/marco/marco').then((m) => m.Marco),
    children: [
      { path: 'admin', loadChildren: () => import('./administracion.routes').then((m) => m.RUTAS_ADMINISTRACION) },
      { path: '', loadChildren: () => import('@features/portal/portal.routes').then((m) => m.RUTAS_PORTAL) },
    ],
  },
  { path: '**', redirectTo: 'sistemas' },
];

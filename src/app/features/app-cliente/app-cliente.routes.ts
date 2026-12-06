import { Routes } from '@angular/router';

export const RUTAS_APP_CLIENTE: Routes = [
  {
    path: ':clientId',
    loadComponent: () => import('./pages/aplicativo/aplicativo').then((m) => m.Aplicativo),
  },
  {
    path: ':clientId/callback',
    loadComponent: () => import('./pages/aplicativo-callback/aplicativo-callback').then((m) => m.AplicativoCallback),
  },
];

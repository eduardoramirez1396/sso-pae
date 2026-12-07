import { Routes } from '@angular/router';
import { sistemaExterno } from './guards/sistema-externo.guard';

export const RUTAS_APP_CLIENTE: Routes = [
  {
    path: ':clientId',
    canActivate: [sistemaExterno],
    loadComponent: () => import('./pages/aplicativo/aplicativo').then((m) => m.Aplicativo),
  },
  {
    path: ':clientId/callback',
    loadComponent: () => import('./pages/aplicativo-callback/aplicativo-callback').then((m) => m.AplicativoCallback),
  },
];

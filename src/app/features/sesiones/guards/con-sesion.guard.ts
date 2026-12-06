import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SesionesService } from '../services/sesiones.service';

export const conSesion: CanActivateFn = (_ruta, estado) => {
  const sesiones = inject(SesionesService);
  const router = inject(Router);
  sesiones.revisarVencimiento();
  if (sesiones.sesionActual()) return true;
  return router.createUrlTree(['/sso/ingreso'], { queryParams: { continuar: estado.url } });
};

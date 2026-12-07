import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Permiso, SesionService } from '../services/sesion.service';

export const conPermiso =
  (...permisos: Permiso[]): CanActivateFn =>
  () => {
    const sesion = inject(SesionService);
    return permisos.some((p) => sesion.puede(p)) || inject(Router).createUrlTree(['/procesos']);
  };

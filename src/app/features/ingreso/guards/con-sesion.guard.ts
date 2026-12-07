import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SesionService } from '../services/sesion.service';

export const conSesion: CanActivateFn = (_, estado) =>
  inject(SesionService).actual() ? true : inject(Router).createUrlTree(['/ingreso'], { queryParams: { volver: estado.url } });

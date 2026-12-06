import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { conSesion } from '@features/sesiones/guards/con-sesion.guard';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { Permiso } from '../models/permiso.model';
import { PermisosService } from '../services/permisos.service';

export function conPermiso(permiso: Permiso): CanActivateFn {
  return (ruta, estado) => {
    const base = conSesion(ruta, estado);
    if (base !== true) return base;
    const persona = inject(SesionesService).personaActual()!;
    const permisos = inject(PermisosService);
    const router = inject(Router);
    if (permisos.debeElegir(persona.sub, 'consola'))
      return router.createUrlTree(['/perfil'], { queryParams: { sistema: 'consola', continuar: estado.url } });
    if (permisos.contexto(persona.sub).permisos.has(permiso)) return true;
    permisos.denegar({ nombre: persona.nombre, sub: persona.sub }, `entrar a ${estado.url.split('?')[0]}`);
    return router.createUrlTree(['/acceso-denegado'], { queryParams: { motivo: 'permiso' } });
  };
}

import { PermisosDelegados } from '../models/delegacion.model';

export const NOMBRE_PERMISO_DELEGADO: Record<keyof PermisosDelegados, string> = {
  crear: 'Registrar a sus compañeros (un administrador aprueba)',
  asignarAccesos: 'Darles y quitarles accesos',
  suspender: 'Suspender una cuenta',
  cerrarSesiones: 'Cerrar sus sesiones abiertas',
  baja: 'Dar de baja una cuenta',
};

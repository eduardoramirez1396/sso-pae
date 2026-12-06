import { DIA } from '@core/tiempo/fechas.util';
import { MetodoFactor, Politica } from '../models/politica.model';

export function politicasSemilla(ahora: number): Politica[] {
  const autor = 'Lucía Ferrer Salas';
  const comun = {
    metodoIngreso: 'cuenta_pae' as const,
    primeraClave: 'enlace' as 'enlace' | 'documento',
    sesionUnica: true,
    ventanaUnica: true,
    autor,
  };
  const pae = {
    ...comun,
    tipo: 'personal_pae' as const,
    dobleFactor: 'obligatorio' as const,
    metodos: ['app', 'correo'] as MetodoFactor[],
    sesionMin: 480,
    inactividadMin: 30,
    intentos: 5,
    diasSinIngreso: 90,
  };
  const cgc = {
    ...comun,
    tipo: 'miembro_cgc' as const,
    dobleFactor: 'opcional' as const,
    metodos: ['correo'] as MetodoFactor[],
    sesionMin: 240,
    inactividadMin: 15,
    intentos: 5,
    diasSinIngreso: 60,
  };
  const prov = {
    ...comun,
    primeraClave: 'documento' as const,
    tipo: 'proveedor' as const,
    dobleFactor: 'obligatorio' as const,
    metodos: ['correo', 'app'] as MetodoFactor[],
    sesionMin: 240,
    inactividadMin: 15,
    intentos: 5,
    diasSinIngreso: 180,
  };
  const campo = {
    ...comun,
    tipo: 'personal_campo' as const,
    dobleFactor: 'obligatorio' as const,
    metodos: ['app'] as MetodoFactor[],
    sesionMin: 720,
    inactividadMin: 60,
    intentos: 5,
    diasSinIngreso: 90,
  };
  return [
    {
      ...pae,
      version: 1,
      publicada: ahora - 150 * DIA,
      sustento: 'Versión inicial acordada con la UTI.',
      inactividadMin: 45,
      sesionUnica: false,
      intentos: 6,
    },
    {
      ...pae,
      version: 2,
      publicada: ahora - 75 * DIA,
      sustento: 'Recomendación de auditoría interna: menos tiempo sin actividad y menos intentos.',
      sesionUnica: false,
    },
    { ...pae, version: 3, publicada: ahora - 12 * DIA, sustento: 'Acuerdo del comité de seguridad: una sola sesión por persona.' },
    { ...cgc, version: 1, publicada: ahora - 150 * DIA, sustento: 'Versión inicial acordada con la UTI.' },
    {
      ...prov,
      version: 1,
      publicada: ahora - 150 * DIA,
      sustento: 'Versión inicial acordada con la UTI.',
      dobleFactor: 'opcional',
      metodos: ['correo'],
    },
    { ...prov, version: 2, publicada: ahora - 40 * DIA, sustento: 'Los proveedores ven contratos y cobros: se exige doble factor.' },
    { ...campo, version: 1, publicada: ahora - 150 * DIA, sustento: 'Versión inicial acordada con la UTI.', sesionMin: 480 },
    { ...campo, version: 2, publicada: ahora - 30 * DIA, sustento: 'Las jornadas en campo duran hasta 12 horas.' },
  ];
}

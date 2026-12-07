import { Delegacion } from '../models/delegacion.model';

/** Unidades que atiende un responsable de accesos: las que se eligieron como ámbito o, si no hay, la suya. */
export function ambitoDe(d: Pick<Delegacion, 'unidad' | 'unidades'>): string[] {
  return d.unidades?.length ? d.unidades : [d.unidad];
}

/** Texto corto del ámbito: "UT Amazonas" o "UT Amazonas, UT Cusco y UT Puno". */
export function ambitoTexto(d: Pick<Delegacion, 'unidad' | 'unidades'>): string {
  const u = ambitoDe(d);
  return u.length > 1 ? `${u.slice(0, -1).join(', ')} y ${u[u.length - 1]}` : u[0];
}

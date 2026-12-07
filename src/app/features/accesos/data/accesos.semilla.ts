import { DIA } from '@core/tiempo/fechas.util';
import { Identidad } from '@features/usuarios/models/identidad.model';
import { Asignacion } from '../models/asignacion.model';

// Los primeros accesos del motor de reglas: quien las escribe y quien las aprueba.
export function accesosMotor(ahora: number, identidades: Identidad[], actuales: Asignacion[]): Asignacion[] {
  const nuevos: [string, string][] = [
    ['u01', 'p-mr-aprobador'],
    ['u02', 'p-mr-editor'],
  ];
  let n = Math.max(0, ...actuales.map((a) => Number(a.id.replace(/\D/g, '')) || 0));
  return nuevos.flatMap(([cod, perfil]) => {
    const id = identidades.find((i) => i.codigo === cod);
    if (!id || actuales.some((a) => a.sub === id.sub && a.perfil === perfil)) return [];
    return [
      {
        id: `A-${String(++n).padStart(3, '0')}`,
        sub: id.sub,
        perfil,
        ambito: 'Sede central',
        desde: ahora,
        otorgadoPor: 'Carga inicial',
        origen: 'directo' as const,
      },
    ];
  });
}

export function asignacionesSemilla(ahora: number, identidades: Identidad[]): Asignacion[] {
  const fijas: [string, string, string][] = [
    ['u01', 'p-seg-oficial', 'Sede central'],
    ['u01', 'p-seg-admin', 'Sede central'],
    ['u01', 'p-consulta', 'Sede central'],
    ['u01', 'p-ctt', 'Sede central'],
    ['u02', 'p-seg-admin', 'Sede central'],
    ['u15', 'p-jut', 'UT Amazonas'],
    ['u15', 'p-gc', 'UT Amazonas'],
    ['u20', 'p-cgc-miembro', 'CGC Amazonas 1'],
    ['u20', 'p-cgc-pres', 'CGC Amazonas 2'],
    ['u12', 'p-prov-rep', 'Empresa A · RUC 20•••••4512'],
    ['u12', 'p-prov-cal', 'Empresa A · RUC 20•••••4512'],
    ['u22', 'p-campo', 'UT Cusco'],
    ['u22', 'p-campo', 'UT Apurímac'],
    ['u22', 'p-sup', 'UT Cusco'],
    ['u18', 'p-gc', 'UT Amazonas'],
    ['u30', 'p-ctt', 'UT Cusco'],
    ['u31', 'p-gc', 'UT Amazonas'],
  ];
  const porCodigo = new Map(identidades.map((i) => [i.codigo, i]));
  const lista: Asignacion[] = [];
  let n = 1;
  for (const [cod, perfil, ambito] of fijas) {
    const id = porCodigo.get(cod);
    if (id)
      lista.push({
        id: `A-${String(n++).padStart(3, '0')}`,
        sub: id.sub,
        perfil,
        ambito,
        desde: ahora - 100 * DIA,
        otorgadoPor: 'Carga inicial',
      });
  }
  for (const i of identidades.filter((x) => Number(x.codigo.slice(1)) >= 40)) {
    const perfil =
      i.tipo === 'miembro_cgc'
        ? 'p-cgc-miembro'
        : i.tipo === 'proveedor'
          ? 'p-prov-cal'
          : i.tipo === 'personal_campo'
            ? 'p-campo'
            : 'p-consulta';
    lista.push({
      id: `A-${String(n++).padStart(3, '0')}`,
      sub: i.sub,
      perfil,
      ambito: i.unidad,
      desde: ahora - 50 * DIA,
      otorgadoPor: 'Carga inicial',
    });
  }
  return lista;
}

import { DIA, MIN } from '@core/tiempo/fechas.util';
import { MetodoFactor } from '@features/politicas/models/politica.model';
import { sinTildes } from '@shared/utils/texto.util';
import { DefPersona } from '../models/def-persona.model';
import { Identidad } from '../models/identidad.model';
import { TipoUsuarioId } from '../models/tipo-usuario.model';
import { completarDemo } from './datos-persona.semilla';

const PERSONAS: DefPersona[] = [
  {
    sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0001',
    codigo: 'u01',
    usuario: 'lucia.ferrer',
    nombre: 'Lucía Ferrer Salas',
    correo: 'lucia.ferrer@pae.example',
    tipo: 'personal_pae',
    unidad: 'Sede central · Oficina de seguridad',
    cargo: 'Oficial de seguridad de la información',
    factor: 'app',
    exigeAutenticador: true,
    directorio: true,
    diasSinIngreso: 1,
  },
  {
    sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0002',
    codigo: 'u02',
    usuario: 'martin.rojas',
    nombre: 'Martín Rojas Vela',
    correo: 'martin.rojas@pae.example',
    tipo: 'personal_pae',
    unidad: 'Sede central · UTI',
    cargo: 'Administrador de accesos',
    factor: 'app',
    exigeAutenticador: true,
    directorio: true,
    diasSinIngreso: 0,
  },
  {
    sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0015',
    codigo: 'u15',
    usuario: 'carmen.aliaga',
    nombre: 'Carmen Aliaga Torres',
    correo: 'carmen.aliaga@pae.example',
    correoPersonal: 'carmen.aliaga.t@correo.example',
    tipo: 'personal_pae',
    unidad: 'UT Amazonas',
    cargo: 'Jefa de la unidad territorial',
    factor: 'correo',
    directorio: true,
    diasSinIngreso: 0,
  },
  {
    sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0020',
    codigo: 'u20',
    usuario: 'jorge.paredes',
    nombre: 'Jorge Paredes Lino',
    correo: 'jorge.paredes@cgc.example',
    tipo: 'miembro_cgc',
    unidad: 'CGC Amazonas 1',
    cargo: 'Miembro del comité de compra',
    factor: null,
    diasSinIngreso: 3,
  },
  {
    sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0012',
    codigo: 'u12',
    usuario: 'elena.campos',
    nombre: 'Elena Campos Ríos',
    correo: 'elena.campos@empresa-a.example',
    tipo: 'proveedor',
    unidad: 'Empresa A · RUC 20•••••4512',
    cargo: 'Representante de la empresa',
    factor: 'correo',
    diasSinIngreso: 0,
  },
  {
    sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0022',
    codigo: 'u22',
    usuario: 'raul.mendoza',
    nombre: 'Raúl Mendoza Cáceres',
    correo: 'raul.mendoza@pae.example',
    correoPersonal: 'raulmendozac@correo.example',
    tipo: 'personal_campo',
    unidad: 'UT Cusco',
    cargo: 'Supervisor de plantas',
    factor: 'app',
    diasSinIngreso: 0,
  },
  {
    sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0018',
    codigo: 'u18',
    usuario: 'pedro.salinas',
    nombre: 'Pedro Salinas Vega',
    correo: 'pedro.salinas@pae.example',
    tipo: 'personal_pae',
    unidad: 'UT Amazonas',
    cargo: 'Gestor de compras',
    factor: 'correo',
    directorio: true,
    diasSinIngreso: 95,
  },
  {
    sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0030',
    codigo: 'u30',
    usuario: 'sofia.nunez',
    nombre: 'Sofía Núñez Arce',
    correo: 'sofia.nunez@pae.example',
    tipo: 'personal_pae',
    unidad: 'UT Cusco',
    cargo: 'Coordinadora técnica territorial',
    factor: 'correo',
    bloqueada: true,
    directorio: true,
    diasSinIngreso: 2,
  },
  {
    sub: '0b5e6f3a-7c1d-4f2a-9e10-01a1c0de0031',
    codigo: 'u31',
    usuario: 'ivan.prado',
    nombre: 'Iván Prado Ruiz',
    correo: 'ivan.prado@pae.example',
    tipo: 'personal_pae',
    unidad: 'UT Amazonas',
    cargo: 'Asistente administrativo',
    factor: 'correo',
    estado: 'suspendida',
    directorio: true,
    diasSinIngreso: 40,
  },
];

const NOMBRES = ['Ana', 'Luis', 'Rosa', 'Hugo', 'Inés', 'Pablo', 'Nora', 'Tomás', 'Gina', 'Óscar', 'Vilma', 'Ciro', 'Delia', 'Mario'];

const APELLIDOS = [
  'Ccori Vargas',
  'Ríos Castro',
  'Poma Rivas',
  'Salas Flores',
  'Llanos Ramos',
  'Ugarte Chávez',
  'Paucar Medina',
  'Vera Torres',
  'Yupa Salas',
  'Ortega Luna',
  'Cano Villar',
  'Benites Paz',
  'Arana Soto',
  'Mejía Lara',
];

const GENERADOS: { tipo: TipoUsuarioId; unidad: string; cargo: string; factor: MetodoFactor | null; dominio: string; n: number }[] = [
  { tipo: 'miembro_cgc', unidad: 'CGC Amazonas 1', cargo: 'Miembro del comité de compra', factor: null, dominio: 'cgc.example', n: 4 },
  { tipo: 'miembro_cgc', unidad: 'CGC Amazonas 2', cargo: 'Miembro del comité de compra', factor: 'correo', dominio: 'cgc.example', n: 3 },
  { tipo: 'personal_pae', unidad: 'UT Amazonas', cargo: 'Asistente técnico', factor: 'correo', dominio: 'pae.example', n: 3 },
  {
    tipo: 'proveedor',
    unidad: 'Empresa B · RUC 20•••••7731',
    cargo: 'Responsable de calidad',
    factor: 'correo',
    dominio: 'empresa-b.example',
    n: 2,
  },
  { tipo: 'personal_campo', unidad: 'UT Amazonas', cargo: 'Supervisor de plantas', factor: 'app', dominio: 'pae.example', n: 2 },
];

export function personasSemilla(ahora: number): Identidad[] {
  const base = (d: DefPersona): Identidad => ({
    sub: d.sub,
    codigo: d.codigo,
    usuario: d.usuario,
    nombre: d.nombre,
    correo: d.correo,
    correoPersonal: d.correoPersonal,
    tipo: d.tipo,
    unidad: d.unidad,
    cargo: d.cargo,
    estado: d.estado ?? 'activa',
    bloqueada: d.bloqueada ?? false,
    bloqueadaEn: d.bloqueada ? ahora - 2 * DIA : undefined,
    fallidos: d.bloqueada ? 5 : 0,
    factor: d.factor,
    exigeAutenticador: d.exigeAutenticador ?? false,
    idDirectorio: d.directorio ? `ad-${d.sub.slice(-8)}` : undefined,
    ultimoIngreso: d.diasSinIngreso === undefined ? undefined : ahora - d.diasSinIngreso * DIA - 3 * 60 * MIN,
    claveCambiada: ahora - 40 * DIA,
    creado: ahora - 300 * DIA,
    creadoPor: 'Carga inicial',
  });
  const lista = PERSONAS.map(base);
  let i = 0;
  let correlativo = 40;
  for (const g of GENERADOS) {
    for (let k = 0; k < g.n; k++) {
      const nombre = `${NOMBRES[i % NOMBRES.length]} ${APELLIDOS[(i * 5 + 3) % APELLIDOS.length]}`;
      const [n1, a1] = [nombre.split(' ')[0], nombre.split(' ')[1]];
      const usuario = sinTildes(`${n1}.${a1}`);
      const sub = `0b5e6f3a-7c1d-4f2a-9e10-01a1c0de${String(correlativo).padStart(4, '0')}`;
      lista.push(
        base({
          sub,
          codigo: `u${correlativo}`,
          usuario,
          nombre,
          correo: `${usuario}@${g.dominio}`,
          tipo: g.tipo,
          unidad: g.unidad,
          cargo: g.cargo,
          factor: g.factor,
          diasSinIngreso: (i * 7) % 20,
          directorio: g.tipo === 'personal_pae',
        }),
      );
      i++;
      correlativo++;
    }
  }
  return lista.map(completarDemo);
}

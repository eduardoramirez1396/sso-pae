import { Sexo } from '../models/identidad.model';
import { DatosReniec } from '../models/reniec.model';

const NOMBRES: Record<Sexo, string[]> = {
  F: ['María Elena', 'Rosa Amelia', 'Juana Beatriz', 'Carla Sofía', 'Milagros', 'Yesenia', 'Flor de María', 'Nélida'],
  M: ['José Antonio', 'Luis Alberto', 'Pedro Pablo', 'Juan Diego', 'Wilmer', 'Percy', 'Carlos Enrique', 'Hernán'],
};

const APELLIDOS = [
  'Huamán',
  'Chávez',
  'Mamani',
  'Torres',
  'Ccori',
  'Vilca',
  'Paredes',
  'Salinas',
  'Yupanqui',
  'Rojas',
  'Arce',
  'Medina',
  'Tello',
];

export function reniecDemo(dni: string): DatosReniec | null {
  if (!/^\d{8}$/.test(dni) || dni.startsWith('00')) return null;
  const h = [...dni].reduce((a, c) => (a * 31 + Number(c) + 7) % 1_000_003, 11);
  const sexo: Sexo = h % 2 ? 'F' : 'M';
  return {
    nombres: NOMBRES[sexo][h % 8],
    apellidoPaterno: APELLIDOS[h % APELLIDOS.length],
    apellidoMaterno: APELLIDOS[(h * 7 + 3) % APELLIDOS.length],
    sexo,
    nacimiento: `${1964 + (h % 38)}-${String(1 + (h % 12)).padStart(2, '0')}-${String(1 + (h % 28)).padStart(2, '0')}`,
  };
}

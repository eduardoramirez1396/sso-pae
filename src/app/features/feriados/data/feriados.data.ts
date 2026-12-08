import { Feriado } from '../models/feriado.model';

const GOB = 'https://www.gob.pe/institucion/';
const MTPE = `${GOB}mtpe/normas-legales/8788836-020-2026-tr`;

// Las fechas van como mes y día; todas son de 2026.
const en = (nombre: string, fechas: string, regiones: string[], norma: string, cadaAnio: boolean): Feriado => {
  const [desde, hasta] = fechas.split(' al ');
  const id = `2026-${desde}${regiones.length ? `-${regiones[0].toLowerCase().replace(' ', '-')}` : ''}`;
  return { id, nombre, desde: `2026-${desde}`, hasta: hasta ? `2026-${hasta}` : '', regiones, cadaAnio, norma };
};
const fijo = (nombre: string, fechas: string) => en(nombre, fechas, [], '', true);
const pais = (nombre: string, fechas: string, norma = '') => en(nombre, fechas, [], norma, false);
const region = (donde: string, nombre: string, fechas: string, norma: string) => en(nombre, fechas, donde.split(', '), norma, false);

// La lista oficial de 2026 que publicó gob.pe/feriados. Un día no laborable también cuenta: el PAE es sector público.
export const FERIADOS: Feriado[] = [
  fijo('Año Nuevo', '01-01'),
  pais('Día no laborable del sector público', '01-02'),
  pais('Semana Santa', '04-02 al 04-03'),
  fijo('Día del Trabajo', '05-01'),
  fijo('Batalla de Arica y Día de la Bandera', '06-07'),
  fijo('San Pedro y San Pablo', '06-29'),
  fijo('Día de la Fuerza Aérea', '07-23'),
  pais('Día no laborable', '07-27', `${GOB}pcm/normas-legales/8180439-075-2026-pcm`),
  fijo('Fiestas Patrias', '07-28 al 07-29'),
  fijo('Batalla de Junín', '08-06'),
  fijo('Santa Rosa de Lima', '08-30'),
  fijo('Combate de Angamos', '10-08'),
  fijo('Día de Todos los Santos', '11-01'),
  fijo('Inmaculada Concepción', '12-08'),
  fijo('Batalla de Ayacucho', '12-09'),
  fijo('Navidad', '12-25'),
  region('Tumbes', 'Grito de Independencia de Tumbes', '01-07', `${GOB}regiontumbes/normas-legales/2471903-012_2004`),
  region('Áncash', 'Aniversario de Áncash', '02-12', `${GOB}regionancash/normas-legales/8128987-002-2025-gra-cr-ancash`),
  region('Huancavelica', 'Día de la Mujer', '03-08', `${GOB}regionhuancavelica/normas-legales/744747-022-gr-hvca-cr`),
  region('Ica', 'Festival de la Vendimia', '03-19', 'Ley N.° 16904'),
  region('Moquegua', 'Aniversario de Ilo', '05-26', `${GOB}regionmoquegua/normas-legales/8129253-002-2020-cr-grm`),
  region('Tacna', 'Batalla del Alto de la Alianza', '05-26', 'Ley N.° 24681'),
  region(
    'Ucayali',
    'Aniversario de Ucayali',
    '06-18',
    `${GOB}regionucayali/normas-legales/2976066-ordenanza-regional-nro-0004-2019-gru-gr`,
  ),
  region('Huánuco', 'Día del Campesino y San Juan', '06-24', 'Ordenanza Regional N.° 069-2017-GRHCO'),
  region('Loreto', 'Fiesta de San Juan', '06-24', `${GOB}regionloreto/normas-legales/2489064-010-2009-grl-cr`),
  region('Ucayali', 'Fiesta de San Juan', '06-24', `${GOB}regionucayali/normas-legales/8085147-004-2004-gru-cr`),
  region('Huánuco', 'Inmolación de Leoncio Prado', '07-15', 'Ordenanza Regional N.° 078-2014-CR-GRH'),
  region('Tumbes', 'Batalla de Zarumilla', '07-24', `${GOB}regiontumbes/normas-legales/7860392-007_2024-grt-cr-cd`),
  region('Huánuco', 'Fiesta del Sol', '07-27', 'Ordenanza Regional N.° 019-2023-GRH-CR'),
  region('Loreto', 'Día del Río Amazonas', '08-13', `${GOB}regionloreto/normas-legales/2676685-010-2012-grl-cr`),
  region('Tacna', 'Reincorporación de Tacna', '08-28', 'Ley N.° 23849'),
  region('Apurímac', 'Virgen de Cocharcas', '09-08', `${GOB}regionapurimac/normas-legales/8153880-701-2015-gr-apurimac-gr`),
  region('Junín', 'Aniversario de Junín', '09-13', 'Ordenanza Regional N.° 303-GRJ/CR'),
  region('Tacna', 'Señor de Locumba', '09-14', 'Ordenanza Regional N.° 013-2015-CR/GOB.REG.TACNA'),
  region('Moquegua', 'Santa Fortunata', '10-14', `${GOB}regionmoquegua/normas-legales/8129380-09-2019-cr-grm`),
  region('Ayacucho', 'Día de la Canción Ayacuchana', '11-06', `${GOB}regionayacucho/normas-legales/1338314-002-2013-gra-cr`),
  region('Cajamarca, La Libertad, Lambayeque, Piura', 'Día no laborable', '11-13 al 11-14', MTPE),
  region('Cusco, Ucayali', 'Día no laborable', '11-15', MTPE),
  region('Callao, Lima', 'Día no laborable', '11-16', MTPE),
  region('Moquegua', 'Aniversario de Moquegua', '11-25', ''),
  region('La Libertad', 'Virgen de la Puerta', '12-15', `${GOB}regionlalibertad/normas-legales/3818134-028-2022-grll-cr`),
  region('La Libertad', 'Independencia de Trujillo', '12-29', 'Ley N.° 4185'),
];

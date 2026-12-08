// Con número: sin él no se pueden encontrar.
export const TIPOS_NORMA: { t: string; numerada: boolean; siglas?: string[] }[] = [
  { t: 'Ley', numerada: true },
  { t: 'Decreto Legislativo', numerada: true, siglas: ['dl', 'd.l.', 'd. leg.', 'dleg'] },
  { t: 'Decreto Supremo', numerada: true, siglas: ['ds', 'd.s.'] },
  { t: 'Decreto de Urgencia', numerada: true, siglas: ['du', 'd.u.'] },
  { t: 'Resolución Ministerial', numerada: true, siglas: ['rm', 'r.m.'] },
  { t: 'Resolución de Dirección Ejecutiva', numerada: true, siglas: ['rde', 'r.d.e.'] },
  { t: 'Resolución', numerada: true },
  { t: 'Norma Técnica', numerada: true, siglas: ['nt'] },
  { t: 'Procedimiento', numerada: false },
  { t: 'Directiva', numerada: false },
  { t: 'Protocolo', numerada: false },
  { t: 'Manual', numerada: false },
  { t: 'Contrato', numerada: false },
  { t: 'Bases', numerada: false },
  { t: 'Otro documento', numerada: false },
];

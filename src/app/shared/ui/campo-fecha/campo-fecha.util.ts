export const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'setiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export const iso = (a: number, m: number, d: number) => `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export const partes = (v: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v ?? '');
  return m ? { a: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) } : null;
};

export const valida = (a: number, m: number, d: number) => {
  const f = new Date(a, m, d);
  return f.getFullYear() === a && f.getMonth() === m && f.getDate() === d;
};

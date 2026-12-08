export const MIN = 60_000;

export const DIA = 86_400_000;

export function fechaHora(ms: number | undefined): string {
  if (!ms) return '—';
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23' }).format(ms);
}

export function fecha(ms: number | undefined): string {
  if (!ms) return '—';
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(ms);
}

export const hora = (ms: number) => new Intl.DateTimeFormat('es-PE', { timeStyle: 'short', hourCycle: 'h23' }).format(ms);

export function duracion(ms: number): string {
  if (ms <= 0) return '0 s';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const seg = s % 60;
  if (d > 0) return `${d} d ${h} h`;
  if (h > 0) return `${h} h ${m} min`;
  if (m > 0) return `${m} min ${String(seg).padStart(2, '0')} s`;
  return `${seg} s`;
}

export function hace(ms: number | undefined, ahora: number): string {
  if (!ms) return 'nunca';
  const dif = Math.max(0, ahora - ms);
  const m = Math.floor(dif / MIN);
  if (m < 1) return 'hace un momento';
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return `hace ${d} d`;
}

export function isoLocal(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Para contar días sin que importen la hora ni el huso: cada fecha es un número.
export const diaDe = (iso: string): number => Date.parse(`${iso}T00:00:00Z`) / DIA;

export const isoDe = (dia: number): string => new Date(Math.round(dia) * DIA).toISOString().slice(0, 10);

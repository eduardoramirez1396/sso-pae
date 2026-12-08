import { Evento } from '@core/auditoria/evento.model';
import { ALCANCES } from '@features/alcances/data/alcances.data';
import { enTexto } from '@features/alcances/utils/alcance.util';
import { Marca, Regla } from '@features/reglas/models/regla.model';
import { Activacion, Situacion } from '@features/situaciones/models/situacion.model';
import { textoDonde } from '@features/situaciones/utils/situacion.util';

const donde = (s: Situacion, a: Activacion) => textoDonde(enTexto(ALCANCES.find((x) => x.id === s.alcance) ?? ALCANCES[0]), a.ambitos);

type Anotar = (m: Marca | undefined, accion: Evento['accion'], detalle: string) => void;

const anotador =
  (l: Evento[], clave: string, objeto: string, url: string): Anotar =>
  (m, accion, detalle) => {
    if (m) l.push({ id: `${clave}-${accion}`, t: m.t, actor: m.por, sub: m.sub, accion, objeto, url, detalle });
  };

// Lo que habría quedado anotado si los ejemplos se hubieran hecho a mano.
export function eventosDe(reglas: Regla[], situaciones: Situacion[]): Evento[] {
  const l: Evento[] = [];
  for (const r of reglas)
    for (const v of r.versiones) {
      const anotar = anotador(l, `${r.codigo}-${v.n}`, `${r.codigo} ${v.contenido.nombre}`, `/reglas/${r.codigo}`);
      anotar(v.creada, 'crear', v.n > 1 ? `Creó la versión ${v.n} a partir de la ${v.n - 1}. ${v.cambio}` : 'Creó la regla.');
      anotar(v.pedida, 'pedir', `Pidió aprobar la versión ${v.n}.`);
      anotar(v.aprobada, 'aprobar', `Aprobó la versión ${v.n}.`);
      anotar(v.publicada, 'publicar', `Publicó la versión ${v.n}.`);
    }
  for (const s of situaciones)
    for (const a of s.activaciones) {
      const anotar = anotador(l, a.id, s.nombre, `/situaciones/${s.id}`);
      anotar(a.activada, 'activar', `Activó la situación ${donde(s, a)}. Sustento: ${a.sustento}`);
      anotar(a.terminada, 'desactivar', `Terminó la situación ${donde(s, a)}. Motivo: ${a.terminada?.motivo}.`);
    }
  return l;
}

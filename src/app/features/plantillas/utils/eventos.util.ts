import { Evento } from '@core/auditoria/evento.model';
import { Marca, Regla } from '@features/reglas/models/regla.model';

// Lo que habría quedado anotado si la plantilla se hubiera hecho a mano.
export function eventosDe(reglas: Regla[]): Evento[] {
  const l: Evento[] = [];
  for (const r of reglas)
    for (const v of r.versiones) {
      const anotar = (m: Marca | undefined, accion: Evento['accion'], detalle: string) => {
        const objeto = `${r.codigo} ${v.contenido.nombre}`;
        if (m)
          l.push({
            id: `${r.codigo}-${v.n}-${accion}`,
            t: m.t,
            actor: m.por,
            sub: m.sub,
            accion,
            objeto,
            url: `/reglas/${r.codigo}`,
            detalle,
          });
      };
      anotar(v.creada, 'crear', v.n > 1 ? `Creó la versión ${v.n} a partir de la ${v.n - 1}. ${v.cambio}` : 'Creó la regla.');
      anotar(v.pedida, 'pedir', `Pidió aprobar la versión ${v.n}.`);
      anotar(v.aprobada, 'aprobar', `Aprobó la versión ${v.n}.`);
      anotar(v.publicada, 'publicar', `Publicó la versión ${v.n}.`);
    }
  return l;
}

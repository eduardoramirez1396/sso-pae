import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SituacionesService } from '@features/situaciones/services/situaciones.service';
import { Icono } from '@shared/ui/icono/icono';
import { CasosService } from '../../services/casos.service';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { ReglasService } from '../../services/reglas.service';
import { DatosService } from '../../services/datos.service';
import { conSituacion } from '../../utils/conectar.util';
import { cubreTodo, sinDar, tapados } from '../../utils/consejos.util';
import { SITUACION, situacionesPrevistas } from '../../utils/contexto.util';
import { evaluar } from '../../utils/evaluar.util';
import { ultima } from '../../utils/version.util';

interface Consejo {
  t: string;
  accion?: string;
  hacer?: () => void;
}

const LISTA = new Intl.ListFormat('es');
const O = new Intl.ListFormat('es', { type: 'disjunction' });

// Lo que conviene mirar antes de pedir la aprobación. No obliga a nada.
@Component({
  selector: 'app-consejos-regla',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @if (consejos().length) {
      <section class="tarjeta animar-aparecer mb-3 flex gap-3 px-4 py-3" aria-label="Recomendaciones">
        <app-icono n="bombilla" [tam]="18" class="mt-0.5 shrink-0 text-amber-600" />
        <ul class="grid min-w-0 flex-1 gap-1.5">
          @for (c of consejos(); track c.t) {
            <li class="flex flex-wrap items-baseline gap-x-3 text-[13.5px]">
              {{ c.t }}
              @if (c.hacer) {
                <button type="button" class="enlace" (click)="c.hacer()">{{ c.accion }}</button>
              }
            </li>
          }
        </ul>
      </section>
    }
  `,
})
export class ConsejosRegla {
  private readonly editor = inject(EditorReglaStore);
  private readonly reglasService = inject(ReglasService);
  private readonly situacionesService = inject(SituacionesService);
  private readonly datosService = inject(DatosService);
  private readonly casosService = inject(CasosService);

  private readonly previstas = computed(
    () => new Set(situacionesPrevistas(this.editor.contenido(), this.reglasService.fuente, [this.editor.codigo()])),
  );

  protected readonly consejos = computed<Consejo[]>(() => {
    const r = this.editor.revision();
    const c = this.editor.contenido();
    // Primero se termina de armar.
    if (!this.editor.editable() || c.tipo === 'parametro' || Object.keys({ ...r.items, ...r.condiciones, ...r.formulas }).length || r.valor)
      return [];
    if (c.tipo === 'tabla' && !c.items.length) return [];
    return [...(c.tipo === 'tabla' ? [...this.orden(), ...this.respuestas()] : []), ...this.vecinas(), ...this.pruebas()].slice(0, 4);
  });

  private orden(): Consejo[] {
    return tapados(this.editor.contenido(), this.editor.buscar()).map((x) => ({
      t: `El ítem ${x.item + 1} nunca se usa: el ítem ${x.por + 1} está antes y ya recibe esos casos.`,
      accion: `Ponerlo antes del ${x.por + 1}`,
      hacer: () => this.editor.moverItem(x.item, x.por),
    }));
  }

  private respuestas(): Consejo[] {
    const c = this.editor.contenido();
    const faltan = sinDar(c);
    const l: Consejo[] = faltan.length ? [{ t: `Ningún ítem responde ${O.format(faltan)}.` }] : [];
    if (c.valor || c.formula || cubreTodo(c, this.editor.buscar())) return l;
    // Si solo queda una respuesta sin dar, casi siempre es la de los demás.
    const sola = faltan.length === 1 ? faltan[0] : '';
    return [
      ...(sola ? [] : l),
      {
        t: sola ? `A quien no cumple ningún ítem, ¿le respondes ${sola}?` : 'Di qué se responde a quien no cumple ningún ítem.',
        ...(sola ? { accion: `Sí, ${sola}`, hacer: () => this.editor.cambiarToma(null, { valor: sola, formula: undefined }) } : {}),
      },
    ];
  }

  // Lo que ya prevén las reglas del mismo proceso.
  private vecinas(): Consejo[] {
    const suya = this.editor.regla()!;
    const otras = this.reglasService.deProceso(suya.proceso).filter((r) => r.activa && r.codigo !== suya.codigo);
    const preven = (nombre: string) =>
      otras.filter((r) =>
        ultima(r).contenido.items.some((i) => i.condiciones.some((x) => x.dato === SITUACION && x.valores.includes(nombre))),
      );
    const s = this.situacionesService
      .lista()
      .filter((x) => !this.previstas().has(x.nombre))
      .map((x) => ({ nombre: x.nombre, l: preven(x.nombre) }))
      .sort((a, b) => b.l.length - a.l.length)[0];
    if (!s?.l.length) return [];
    return [
      {
        t: `${LISTA.format(s.l.map((r) => r.codigo))} ${s.l.length > 1 ? 'cambian' : 'cambia'} con ${s.nombre}. ¿Esta también?`,
        accion: 'Sí, preverlo',
        hacer: () => this.editor.cambiar(conSituacion(this.editor.contenido(), this.datosService.situacion(), s.nombre)),
      },
    ];
  }

  private pruebas(): Consejo[] {
    const c = this.editor.contenido();
    const casos = this.casosService.de(this.editor.codigo());
    if (!casos.length) return [{ t: 'Agrega un caso para ver qué responde.' }];
    if (c.tipo !== 'tabla') return [];
    const pasan = ['', ...this.previstas()];
    const tocados = new Set(
      casos.flatMap((k) =>
        pasan.map((s) => evaluar(c, { ...k.datos, [SITUACION]: s }, this.reglasService.fuente, { vistas: [this.editor.codigo()] }).item),
      ),
    );
    const sin = c.items.flatMap((_, k) => (tocados.has(k + 1) ? [] : [String(k + 1)]));
    return sin.length ? [{ t: `Ningún caso prueba ${sin.length > 1 ? 'los ítems' : 'el ítem'} ${LISTA.format(sin)}.` }] : [];
  }
}

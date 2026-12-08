import { ChangeDetectionStrategy, Component, computed, effect, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SituacionesService } from '@features/situaciones/services/situaciones.service';
import { enCurso } from '@features/situaciones/utils/situacion.util';
import { Icono } from '@shared/ui/icono/icono';
import { Caso, ResultadoCaso } from '../../models/caso.model';
import { Dato } from '../../models/dato.model';
import { CasosService } from '../../services/casos.service';
import { DatosService } from '../../services/datos.service';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { ReglasService } from '../../services/reglas.service';
import { pedido, respuesta } from '../../utils/consulta-api.util';
import { datosPedidos, NORMAL, SITUACION, situacionesPrevistas } from '../../utils/contexto.util';
import { evaluar } from '../../utils/evaluar.util';
import { textoValor } from '../../utils/valor.util';
import { CampoValor } from '../campo-valor/campo-valor';

@Component({
  selector: 'app-probar-regla',
  imports: [CampoValor, Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'tarjeta block overflow-clip' },
  templateUrl: './probar-regla.html',
})
export class ProbarRegla {
  protected readonly editor = inject(EditorReglaStore);
  private readonly datosService = inject(DatosService);
  private readonly casosService = inject(CasosService);
  private readonly reglasService = inject(ReglasService);
  private readonly situacionesService = inject(SituacionesService);

  private readonly elegido = signal<string | null>(null);
  protected readonly conCasos = computed(() => this.editor.contenido().tipo !== 'parametro');
  private readonly ids = computed(() => datosPedidos(this.editor.contenido(), this.reglasService.fuente, [this.editor.codigo()]));
  // Solo se piden los datos que usa la regla y los de aquellas en las que se apoya.
  protected readonly datos = computed<Dato[]>(() =>
    this.ids()
      .filter((id) => id !== SITUACION)
      .map(this.datosService.dato)
      .filter((d): d is Dato => !!d),
  );
  protected readonly situaciones = computed(() => {
    const l = situacionesPrevistas(this.editor.contenido(), this.reglasService.fuente, [this.editor.codigo()]);
    return l.length ? this.situacionesService.nombres().filter((s) => s === NORMAL || l.includes(s)) : [];
  });
  protected readonly situacion = linkedSignal<string[], string>({
    source: this.situaciones,
    computation: (l, antes) => (antes && l.includes(antes.value) ? antes.value : NORMAL),
  });

  protected readonly casos = computed(() =>
    this.casosService.de(this.editor.codigo()).map((caso) => {
      const r = this.evaluar(caso, this.situacion());
      const texto = this.texto(r);
      const normal = this.situacion() === NORMAL ? texto : this.texto(this.evaluar(caso, NORMAL));
      return { caso, r, texto, antes: normal === texto ? '' : normal };
    }),
  );
  protected readonly abierto = computed(
    () => this.casos().find((c) => c.caso.id === this.elegido()) ?? (this.elegido() === '' ? undefined : this.casos()[0]),
  );
  protected readonly razones = computed(() => {
    const r = this.abierto()?.r;
    if (!r) return [];
    const items = r.item ? r.items.filter((i) => i.n === r.item) : r.items;
    return items.map((i) => ({ n: i.n, condiciones: r.item ? i.condiciones : i.condiciones.filter((c) => !c.cumple) }));
  });
  protected readonly api = computed(() => {
    const c = this.editor.contenido();
    const caso = this.abierto()?.caso;
    const s = this.situaciones().length ? this.situacion() : '';
    const r = evaluar(c, { ...caso?.datos, [SITUACION]: s }, this.reglasService.fuente, [this.editor.codigo()]);
    const activa = this.situacionesService.lista().find((x) => x.nombre === s);
    const unidad = s ? ((activa && enCurso(activa, this.reglasService.hoy())?.ambitos[0]) ?? 'UT Piura') : '';
    return {
      ruta: `POST /api/v1/reglas/${this.editor.codigo()}/evaluar`,
      pedido: pedido(this.datos(), caso?.datos ?? {}, unidad),
      respuesta: respuesta(this.editor.codigo(), this.editor.version()!.n, c.salida, r, s),
    };
  });
  protected readonly valorUnico = computed(() => textoValor(this.editor.contenido().salida, this.editor.contenido().valor));

  constructor() {
    effect((alTerminar) => {
      const a = this.abierto();
      this.editor.itemProbado.set(a?.r.item ? a.r.items[a.r.item - 1].id : null);
      this.editor.calculado.set(Object.fromEntries((a?.r.intermedios ?? []).map((x) => [x.id, x.texto])));
      alTerminar(() => {
        this.editor.itemProbado.set(null);
        this.editor.calculado.set({});
      });
    });
  }

  private evaluar(caso: Caso, situacion: string): ResultadoCaso {
    return evaluar(this.editor.contenido(), { ...caso.datos, [SITUACION]: situacion }, this.reglasService.fuente, [this.editor.codigo()]);
  }

  private texto(r: ResultadoCaso): string {
    return textoValor(this.editor.contenido().salida, r.valor) || (r.falta ? 'Falta un dato' : r.califica ? 'Sin valor' : 'No califica');
  }

  protected titulo(r: ResultadoCaso, texto: string): string {
    if (r.falta) return `${r.falta}.`;
    if (r.item) return `Cumple el ítem ${r.item}: ${texto}`;
    if (this.editor.contenido().tipo === 'formula') return texto;
    return r.valor ? `No cumple ningún ítem: ${texto}` : 'No cumple ningún ítem';
  }

  protected abrir(id: string): void {
    this.elegido.set(this.abierto()?.caso.id === id ? '' : id);
  }

  protected agregar(): void {
    this.elegido.set(this.casosService.agregar(this.editor.codigo(), this.abierto()?.caso).id);
  }

  protected nombrar(c: Caso, nombre: string): void {
    this.casosService.cambiar(this.editor.codigo(), c.id, { nombre: nombre.trim() || c.nombre });
  }

  protected llenar(c: Caso, dato: string, v: string): void {
    this.casosService.cambiar(this.editor.codigo(), c.id, { datos: { ...c.datos, [dato]: v } });
  }

  protected quitar(id: string): void {
    this.casosService.quitar(this.editor.codigo(), id);
  }
}

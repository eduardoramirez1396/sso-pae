import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { AlcancesService } from '@features/alcances/services/alcances.service';
import { faltanFeriados, textoSaltados } from '@features/feriados/utils/feriado.util';
import { Icono } from '@shared/ui/icono/icono';
import { Menu } from '@shared/ui/menu-contextual/menu.directive';
import { Caso, ResultadoCaso } from '../../models/caso.model';
import { CasosService } from '../../services/casos.service';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { PruebaReglaStore, Respuesta } from '../../services/prueba-regla.store';
import { pedido, respuesta } from '../../utils/consulta-api.util';
import { EN_LUGAR } from '../../utils/contexto.util';
import { textoValor } from '../../utils/valor.util';
import { CampoValor } from '../campo-valor/campo-valor';

const CERCANOS = 6;

@Component({
  selector: 'app-probar-regla',
  imports: [CampoValor, Icono, Menu, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'tarjeta block overflow-clip' },
  templateUrl: './probar-regla.html',
})
export class ProbarRegla {
  protected readonly editor = inject(EditorReglaStore);
  protected readonly prueba = inject(PruebaReglaStore);
  private readonly casosService = inject(CasosService);
  private readonly alcancesService = inject(AlcancesService);

  // El caso con el que se llega desde Probar muchos casos.
  readonly caso = input<string>();
  private readonly elegido = linkedSignal<string | null>(() => this.caso() ?? null);
  // Un valor para todos no tiene casos, salvo que cambie según la fecha de cada uno.
  protected readonly conCasos = computed(() => this.editor.contenido().tipo !== 'parametro' || !!this.editor.contenido().manda);
  // ¿Y si pasa…? Se prende una o varias a la vez, sin activarlas de verdad.
  private readonly prendidas = signal<string[]>([]);
  protected readonly situaciones = computed(() =>
    this.prueba.previstas().map((s) => ({
      nombre: s.nombre,
      icono: this.alcancesService.de(s.alcance).icono,
      prendida: this.prendidas().includes(s.nombre),
    })),
  );

  protected readonly casos = computed(() =>
    this.casosService.de(this.editor.codigo()).map((caso) => {
      const suyas = this.prueba.activas(caso.datos);
      const pasan = [...new Set([...suyas, ...this.prendidas().filter((s) => this.prueba.previstas().some((x) => x.nombre === s))])];
      const x = this.prueba.responder(caso.datos, pasan);
      const texto = this.prueba.texto(x);
      const normal = pasan.length ? this.prueba.texto(this.prueba.responder(caso.datos, [])) : texto;
      return { ...x, caso, texto, pasan, suyas: suyas.join(', '), antes: normal === texto ? '' : normal };
    }),
  );
  protected readonly abierto = computed(
    () => this.casos().find((c) => c.caso.id === this.elegido()) ?? (this.elegido() === '' ? undefined : this.casos()[0]),
  );
  protected readonly razones = computed(() => {
    const r = this.abierto()?.r;
    if (!r) return [];
    const items = r.item ? r.items.filter((i) => i.n === r.item) : r.items;
    const l = items.map((i) => ({ n: i.n, condiciones: r.item ? i.condiciones : i.condiciones.filter((c) => !c.cumple) }));
    // En una tabla larga basta con los ítems a los que les faltó menos.
    if (l.length <= CERCANOS) return l;
    const menos = [...l].sort((a, b) => a.condiciones.length - b.condiciones.length || a.n - b.n).slice(0, CERCANOS);
    return menos.sort((a, b) => a.n - b.n);
  });
  protected readonly api = computed(() => {
    const a = this.abierto();
    const datos = a?.caso.datos ?? {};
    const { r, n, contenido } = a ?? this.prueba.responder(datos, []);
    return {
      ruta: `POST /api/v1/reglas/${this.editor.codigo()}/evaluar`,
      pedido: pedido(this.prueba.donde(), this.prueba.datos(), datos),
      respuesta: respuesta(this.editor.codigo(), n, contenido.salida, r, a?.pasan ?? []),
    };
  });
  protected readonly valorUnico = computed(() => textoValor(this.editor.contenido().salida, this.editor.contenido().valor));

  constructor() {
    effect((alTerminar) => {
      // Si al caso le respondió otra versión, sus cuentas no son las de la regla que está a la vista.
      const a = this.abierto()?.n === this.editor.version()!.n ? this.abierto() : undefined;
      this.editor.itemProbado.set(a?.r.item ? a.r.items[a.r.item - 1].id : null);
      this.editor.calculado.set(Object.fromEntries((a?.r.intermedios ?? []).map((x) => [x.id, x.texto])));
      alTerminar(() => {
        this.editor.itemProbado.set(null);
        this.editor.calculado.set({});
      });
    });
  }

  // Qué feriados se saltó y qué le falta saber para contar bien.
  protected dias(caso: Caso, r: ResultadoCaso) {
    if (!this.prueba.habiles() || r.falta) return null;
    return {
      saltados: textoSaltados(r.saltados),
      sinLugar: !caso.datos[EN_LUGAR],
      faltan: faltanFeriados(r.incompletos),
      anio: r.incompletos[0],
    };
  }

  protected prender(s: string): void {
    this.prendidas.update((l) => (l.includes(s) ? l.filter((x) => x !== s) : [...l, s]));
  }

  protected titulo({ r, contenido }: Respuesta, texto: string): string {
    if (r.falta) return `${r.falta}.`;
    if (r.item) return `Cumple el ítem ${r.item}: ${texto}`;
    if (contenido.tipo !== 'tabla') return texto;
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

  protected readonly menu = (): ItemMenu[] => [
    { id: 'duplicar', etiqueta: 'Duplicar', icono: 'copiar' },
    { id: 'quitar', etiqueta: 'Quitar', icono: 'papelera', tono: 'peligro', separa: true },
  ];

  protected hacer(que: string, c: Caso): void {
    if (que === 'quitar') this.quitar(c.id);
    else this.elegido.set(this.casosService.agregar(this.editor.codigo(), c).id);
  }

  protected quitar(id: string): void {
    this.casosService.quitar(this.editor.codigo(), id);
  }
}

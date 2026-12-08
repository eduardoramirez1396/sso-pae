import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LUGAR } from '@features/alcances/data/alcances.data';
import { AlcancesService } from '@features/alcances/services/alcances.service';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { faltanFeriados, textoSaltados } from '@features/feriados/utils/feriado.util';
import { SituacionesService } from '@features/situaciones/services/situaciones.service';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { Icono } from '@shared/ui/icono/icono';
import { Menu } from '@shared/ui/menu-contextual/menu.directive';
import { Caso, ResultadoCaso } from '../../models/caso.model';
import { Dato } from '../../models/dato.model';
import { CasosService } from '../../services/casos.service';
import { DatosService } from '../../services/datos.service';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { ReglasService } from '../../services/reglas.service';
import { pedido, respuesta } from '../../utils/consulta-api.util';
import { cuentaHabiles, datosPedidos, EN_LUGAR, idDonde, SITUACION, situacionesPrevistas, UNE } from '../../utils/contexto.util';
import { evaluar } from '../../utils/evaluar.util';
import { textoValor } from '../../utils/valor.util';
import { CampoValor } from '../campo-valor/campo-valor';

@Component({
  selector: 'app-probar-regla',
  imports: [CampoValor, Icono, Menu, RouterLink],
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
  private readonly alcancesService = inject(AlcancesService);
  private readonly catalogosService = inject(CatalogosService);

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
  private readonly previstas = computed(() => {
    const l = new Set(situacionesPrevistas(this.editor.contenido(), this.reglasService.fuente, [this.editor.codigo()]));
    return this.situacionesService.lista().filter((s) => l.has(s.nombre));
  });
  // ¿Y si pasa…? Se prende una o varias a la vez, sin activarlas de verdad.
  private readonly prendidas = signal<string[]>([]);
  protected readonly situaciones = computed(() =>
    this.previstas().map((s) => ({
      nombre: s.nombre,
      icono: this.alcancesService.de(s.alcance).icono,
      prendida: this.prendidas().includes(s.nombre),
    })),
  );
  private readonly habiles = computed(() => cuentaHabiles(this.editor.contenido(), this.reglasService.fuente, [this.editor.codigo()]));
  protected readonly donde = computed<Dato[]>(() => {
    const l = new Set(this.previstas().map((s) => s.alcance));
    if (this.habiles()) l.add(LUGAR);
    return this.alcancesService
      .lista()
      .filter((a) => l.has(a.id))
      .map((a): Dato =>
        a.id === LUGAR
          ? { id: idDonde(a.id), nombre: a.dato, tipo: 'lista', opciones: this.catalogosService.territorios() }
          : { id: idDonde(a.id), nombre: a.dato, tipo: 'texto' },
      );
  });
  protected readonly campos = computed(() => [...this.donde(), ...this.datos()]);

  protected readonly casos = computed(() =>
    this.casosService.de(this.editor.codigo()).map((caso) => {
      const suyas = this.suyas(caso);
      const pasan = [...new Set([...suyas, ...this.prendidas().filter((s) => this.previstas().some((x) => x.nombre === s))])];
      const r = this.evaluar(caso, pasan);
      const texto = this.texto(r);
      const normal = pasan.length ? this.texto(this.evaluar(caso, [])) : texto;
      return { caso, r, texto, pasan, suyas: suyas.join(', '), antes: normal === texto ? '' : normal };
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
    const pasan = this.abierto()?.pasan ?? [];
    const r = this.evaluar(caso ?? { id: '', nombre: '', datos: {} }, pasan);
    return {
      ruta: `POST /api/v1/reglas/${this.editor.codigo()}/evaluar`,
      pedido: pedido(this.donde(), this.datos(), caso?.datos ?? {}),
      respuesta: respuesta(this.editor.codigo(), this.editor.version()!.n, c.salida, r, pasan),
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

  // Las que hoy están activas para el lugar, el lote, el proveedor o el colegio de este caso.
  private suyas(caso: Caso): string[] {
    const l = this.situacionesService.deCaso(
      Object.fromEntries(this.alcancesService.lista().map((a) => [a.id, caso.datos[idDonde(a.id)] ?? ''])),
    );
    return l.filter((s) => this.previstas().some((x) => x.nombre === s));
  }

  private evaluar(caso: Caso, pasan: string[]): ResultadoCaso {
    const datos = { ...caso.datos, [SITUACION]: pasan.join(UNE) };
    return evaluar(this.editor.contenido(), datos, this.reglasService.fuente, [this.editor.codigo()]);
  }

  // Qué feriados se saltó y qué le falta saber para contar bien.
  protected dias(caso: Caso, r: ResultadoCaso) {
    if (!this.habiles() || r.falta) return null;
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

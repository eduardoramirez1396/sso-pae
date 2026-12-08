import { computed, effect, inject, Injectable, linkedSignal, signal, untracked } from '@angular/core';
import { pestana } from '@core/almacenamiento/almacenamiento.util';
import { uuid } from '@core/cripto/aleatorio.util';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { textoCatalogo } from '@shared/utils/texto.util';
import { DefinicionDato } from '../models/dato.model';
import { Formula, PasoFormula } from '../models/formula.model';
import { ContenidoRegla, ItemRegla, TipoRegla, Toma } from '../models/regla.model';
import { columnasDe, conDato } from '../utils/celda.util';
import { BuscarDato, buscarEn } from '../utils/contexto.util';
import { formulaNueva, itemNuevo } from '../utils/item.util';
import { puedeCalcularse } from '../utils/revisar.util';
import { limpio, partes, unir } from '../utils/valor.util';
import { publicadaAntes, ultima } from '../utils/version.util';
import { ReglasService } from './reglas.service';

// Desde aquí se lee mejor como tabla.
const MUCHOS = 12;

interface Edicion {
  contenido: ContenidoRegla;
  cambio: string;
}

// Lo que se está editando en la pantalla de una regla, antes de guardar.
@Injectable()
export class EditorReglaStore {
  private readonly reglasService = inject(ReglasService);
  private readonly sesionService = inject(SesionService);

  // Lo pendiente es de quien lo escribió, aunque otra persona entre en la misma pestaña.
  private readonly autor = this.sesionService.actual()?.sub ?? '';

  readonly codigo = signal('');
  readonly numero = signal<number | null>(null);
  // Ítem que cumple el caso abierto en la prueba: se resalta en la regla.
  readonly itemProbado = signal<string | null>(null);
  readonly formulaAbierta = signal<string | null>(null);
  // Lo que da cada fórmula con el caso abierto en la prueba.
  readonly calculado = signal<Record<string, string>>({});

  // Lo que respondía cada ítem con otro tipo de respuesta, por si se vuelve a él.
  private readonly dejadas = new Map<string, Record<string, Toma>>();
  private sinCalcular: DefinicionDato | null = null;

  readonly regla = computed(() => this.reglasService.regla(this.codigo()));
  readonly version = computed(() => {
    const r = this.regla();
    return r && (r.versiones.find((v) => v.n === this.numero()) ?? ultima(r));
  });
  readonly esUltima = computed(() => !!this.regla() && this.version() === ultima(this.regla()!));
  readonly editable = computed(() => {
    const v = this.version();
    return !!this.regla()?.activa && this.esUltima() && v?.estado === 'borrador' && !v.pedida && this.sesionService.puede('REG/REG/MOD');
  });
  // La versión publicada contra la que se compara un borrador.
  readonly anterior = computed(() => {
    const r = this.regla();
    const v = this.version();
    return r && v && publicadaAntes(r, v.n);
  });

  private readonly base = computed(() => {
    const v = this.version();
    return v ? (v.editada ?? v.creada).t : 0;
  });
  private readonly clave = computed(() => `edicion:${this.autor}:${this.codigo()}:${this.version()?.n ?? 0}:${this.base()}`);
  private readonly guardada = computed<Edicion>(() => ({ contenido: this.version()!.contenido, cambio: this.version()!.cambio }));
  private readonly edicion = linkedSignal<string, Edicion>({
    source: this.clave,
    computation: (clave) =>
      untracked(() => {
        const pendiente = this.editable() ? pestana.leer<Edicion | null>(clave, null) : null;
        if (pendiente) pendiente.contenido.formulas ??= [];
        return structuredClone(pendiente ?? this.guardada());
      }),
  });

  readonly contenido = computed(() => (this.editable() ? this.edicion().contenido : this.version()!.contenido));
  // Busca un dato contando las fórmulas de esta regla y el resultado de las demás.
  readonly buscar = computed<BuscarDato>(() => buscarEn(this.contenido().formulas, this.reglasService.fuente));
  readonly cambio = computed(() => (this.editable() ? this.edicion().cambio : this.version()!.cambio));
  readonly sucia = computed(() => this.editable() && JSON.stringify(this.edicion()) !== JSON.stringify(this.guardada()));
  readonly revision = computed(() =>
    this.reglasService.revisar({ n: this.version()!.n, cambio: this.cambio(), contenido: this.contenido() }),
  );
  readonly errorNombre = computed(() => this.reglasService.errorNombre(this.contenido().nombre, this.regla()!.proceso, this.codigo()));

  private readonly cual = computed(() => `${this.codigo()}:${this.version()?.n ?? 0}`);
  readonly enTabla = linkedSignal<string, boolean>({
    source: this.cual,
    computation: () => untracked(() => this.contenido().items.length > MUCHOS),
  });
  // Las columnas no cambian de sitio mientras se llena la tabla.
  readonly columnas = linkedSignal<{ cual: string; usadas: string[] }, string[]>({
    source: () => ({ cual: this.cual(), usadas: columnasDe(this.contenido().items, this.buscar()) }),
    computation: ({ cual, usadas }, antes) => [...new Set([...(antes?.source.cual === cual ? antes.value : []), ...usadas])],
  });

  constructor() {
    // Si la sesión se corta o se recarga la página, lo que se estaba editando sigue ahí.
    effect(() => {
      if (!this.version() || !this.editable()) return;
      if (this.sucia()) pestana.guardar(this.clave(), this.edicion());
      else pestana.borrar(this.clave());
    });
  }

  cambiar(c: Partial<ContenidoRegla>): void {
    if (this.editable()) this.edicion.update((e) => ({ ...e, contenido: { ...e.contenido, ...c } }));
  }

  cambiarMotivo(cambio: string): void {
    if (this.editable()) this.edicion.update((e) => ({ ...e, cambio }));
  }

  guardar(): void {
    const clave = this.clave();
    this.reglasService.guardar(this.codigo(), this.contenido(), this.cambio().trim(), this.base());
    pestana.borrar(clave);
  }

  deshacer(): void {
    this.edicion.set(structuredClone(this.guardada()));
    this.columnas.set(columnasDe(this.contenido().items, this.buscar()));
  }

  agregarColumna(dato: string): void {
    this.columnas.update((l) => [...new Set([...l, dato])]);
  }

  quitarColumna(dato: string): void {
    this.items(this.contenido().items.map((i) => ({ ...i, condiciones: i.condiciones.filter((c) => c.dato !== dato) })));
    this.columnas.update((l) => l.filter((x) => x !== dato));
  }

  // La tabla que viene de Excel, en lugar de la que había o a continuación.
  usarTabla(items: ItemRegla[], general: Toma | undefined, salida: DefinicionDato, reemplaza: boolean): void {
    const c = this.contenido();
    if (reemplaza) this.columnas.set([]);
    this.cambiar({ salida, items: reemplaza ? items : [...c.items.filter((i) => conDato(i).length), ...items], ...general });
    this.enTabla.set(true);
  }

  cambiarTipo(tipo: TipoRegla): void {
    const { tipo: antes, salida: s } = this.contenido();
    if (tipo === antes) return;
    // Una lista no se calcula: se guarda aparte y vuelve al dejar de calcular.
    if (tipo === 'formula') {
      this.sinCalcular = puedeCalcularse(s) ? null : s;
      if (this.sinCalcular) this.cambiarSalida({ nombre: s.nombre, tipo: 'numero' });
    } else if (antes === 'formula' && this.sinCalcular) this.cambiarSalida({ ...this.sinCalcular, nombre: s.nombre });
    const c = this.contenido();
    if (tipo === 'parametro') return this.cambiar({ tipo, formula: undefined });
    if (tipo === 'tabla') return this.cambiar({ tipo, ...(c.items.length ? {} : { items: [itemNuevo()] }) });
    const formulas = c.formulas.length ? c.formulas : [formulaNueva(c.salida.nombre, c.salida.unidad)];
    this.cambiar({ tipo, formulas, formula: c.formula ?? formulas.at(-1)!.id, valor: '' });
  }

  agregarFormula(nombre = ''): string {
    const s = this.contenido().salida;
    const f = formulaNueva(nombre, s.tipo === 'numero' ? s.unidad : '');
    this.cambiar({ formulas: [...this.contenido().formulas, f] });
    this.formulaAbierta.set(f.id);
    return f.id;
  }

  cambiarFormula(id: string, c: Partial<Formula>): void {
    this.cambiar({ formulas: this.contenido().formulas.map((f) => (f.id === id ? { ...f, ...c } : f)) });
  }

  cambiarPasos(id: string, fn: (pasos: PasoFormula[]) => PasoFormula[]): void {
    this.cambiar({ formulas: this.contenido().formulas.map((f) => (f.id === id ? { ...f, pasos: fn(f.pasos) } : f)) });
  }

  duplicarFormula(id: string): void {
    const f = this.contenido().formulas.find((x) => x.id === id);
    if (!f) return;
    const copia = { ...structuredClone(f), id: uuid(), nombre: `Copia de ${f.nombre}`.slice(0, 50) };
    this.cambiar({ formulas: this.contenido().formulas.flatMap((x) => (x.id === id ? [x, copia] : [x])) });
    this.formulaAbierta.set(copia.id);
  }

  quitarFormula(id: string): void {
    if (this.usosFormula(id).length) return;
    this.cambiar({ formulas: this.contenido().formulas.filter((f) => f.id !== id) });
  }

  // Dónde se usa una fórmula, para no quitarla por error.
  usosFormula(id: string): string[] {
    const c = this.contenido();
    const items = c.tipo === 'tabla' ? c.items : [];
    return [
      ...c.formulas.filter((f) => f.pasos.some((p) => p.dato === id)).map((f) => f.nombre || 'otra fórmula'),
      ...items.flatMap((i, k) =>
        i.formula === id || i.condiciones.some((x) => x.dato === id || (x.otro && x.valores.includes(id))) ? [`el ítem ${k + 1}`] : [],
      ),
      ...(c.formula === id ? ['el resultado'] : []),
    ];
  }

  cambiarSalida(salida: DefinicionDato): void {
    const c = this.contenido();
    const clave = (d: DefinicionDato) => [this.codigo(), d.tipo, d.varias ? 'varias' : 'una'].join();
    const puestas: Record<string, Toma> = Object.fromEntries([['', c], ...c.items.map((i) => [i.id, i])]);
    if (clave(salida) !== clave(c.salida)) this.dejadas.set(clave(c.salida), puestas);
    const antes = (clave(salida) !== clave(c.salida) && this.dejadas.get(clave(salida))) || (salida.tipo === c.salida.tipo ? puestas : {});
    // Lo que ya no es una respuesta posible tampoco queda puesto en los ítems.
    const alDia = (id: string): Toma => {
      const { valor, formula } = antes[id] ?? { valor: '' };
      if (formula) return c.formulas.some((f) => f.id === formula) ? { valor: '', formula } : { valor: '', formula: undefined };
      if (salida.tipo !== 'lista') return { valor, formula: undefined };
      const quedan = partes(valor).filter((v) => salida.opciones?.includes(v));
      return { valor: unir(salida.varias ? quedan : quedan.slice(0, 1)), formula: undefined };
    };
    this.cambiar({ salida, ...alDia(''), items: c.items.map((i) => ({ ...i, ...alDia(i.id) })) });
  }

  // Una respuesta nueva, escrita en el mismo ítem que la usa.
  responder(item: string | null, texto: string): void {
    const s = this.contenido().salida;
    const l = s.opciones ?? [];
    const ya = l.find((o) => limpio(o) === limpio(texto));
    const nueva = ya ?? textoCatalogo(texto);
    if (!ya) this.cambiar({ salida: { ...s, opciones: [...l, nueva] } });
    const c = this.contenido();
    const puestas = s.varias ? partes((item ? c.items.find((i) => i.id === item)?.valor : c.valor) ?? '') : [];
    const valor = unir([...new Set([...puestas, nueva])]);
    this.cambiarToma(item, { valor, formula: undefined });
  }

  cambiarToma(item: string | null, t: Toma): void {
    if (item) this.cambiarItem(item, t);
    else this.cambiar(t);
  }

  agregarItem(en = this.contenido().items.length): void {
    const l = [...this.contenido().items];
    l.splice(en, 0, itemNuevo());
    this.items(l);
  }

  cambiarItem(id: string, c: Partial<ItemRegla>): void {
    this.items(this.contenido().items.map((i) => (i.id === id ? { ...i, ...c } : i)));
  }

  quitarItem(id: string): void {
    this.items(this.contenido().items.filter((i) => i.id !== id));
  }

  duplicarItem(id: string): void {
    this.items(
      this.contenido().items.flatMap((i) =>
        i.id === id
          ? [i, { ...i, id: uuid(), condiciones: i.condiciones.map((c) => ({ ...c, id: uuid(), valores: [...c.valores] })) }]
          : [i],
      ),
    );
  }

  moverItem(de: number, a: number): void {
    const l = [...this.contenido().items];
    const [x] = l.splice(de, 1);
    l.splice(a, 0, x);
    this.items(l);
  }

  items(items: ItemRegla[]): void {
    this.cambiar({ items });
  }
}

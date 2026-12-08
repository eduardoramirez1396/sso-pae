import { computed, effect, inject, Injectable, linkedSignal, signal, untracked } from '@angular/core';
import { pestana } from '@core/almacenamiento/almacenamiento.util';
import { uuid } from '@core/cripto/aleatorio.util';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Formula, PasoFormula } from '../models/formula.model';
import { ContenidoRegla, ItemRegla, TipoRegla, Toma } from '../models/regla.model';
import { BuscarDato, buscarEn } from '../utils/contexto.util';
import { formulaNueva, itemNuevo } from '../utils/item.util';
import { puedeCalcularse } from '../utils/revisar.util';
import { publicadaAntes, ultima } from '../utils/version.util';
import { ReglasService } from './reglas.service';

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
  }

  cambiarTipo(tipo: TipoRegla): void {
    const c = this.contenido();
    if (tipo === c.tipo) return;
    if (tipo === 'parametro') return this.cambiar({ tipo, formula: undefined });
    if (tipo === 'tabla') return this.cambiar({ tipo, ...(c.items.length ? {} : { items: [itemNuevo()] }) });
    const salida = puedeCalcularse(c.salida) ? c.salida : { nombre: c.salida.nombre, tipo: 'numero' as const };
    const formulas = c.formulas.length ? c.formulas : [formulaNueva(salida.nombre, salida.unidad)];
    this.cambiar({ tipo, salida, formulas, formula: c.formula ?? formulas.at(-1)!.id, valor: '' });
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

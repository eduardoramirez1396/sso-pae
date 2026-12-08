import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { conHabiles, OPERACIONES } from '../../data/operaciones.data';
import { Dato } from '../../models/dato.model';
import { Formula, Operacion, PasoFormula } from '../../models/formula.model';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { OpcionesReglaService } from '../../services/opciones-regla.service';
import { ReglasService } from '../../services/reglas.service';
import { ajustar } from '../../utils/calcular.util';
import { buscarAntes, tiposPorPaso } from '../../utils/contexto.util';
import { textoFormula } from '../../utils/describir.util';
import { pasoNuevo } from '../../utils/item.util';
import { puedeCalcularse } from '../../utils/revisar.util';
import { aNumero, conMiles } from '../../utils/valor.util';
import { NuevoDato } from '../nuevo-dato/nuevo-dato';

const NUMERO = 'num:';

// Arma una fórmula paso a paso, como en una calculadora: con qué empieza y qué se le hace después.
@Component({
  selector: 'app-editor-formula',
  imports: [Icono, NuevoDato, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './editor-formula.html',
})
export class EditorFormula {
  protected readonly editor = inject(EditorReglaStore);
  private readonly opcionesService = inject(OpcionesReglaService);
  private readonly reglasService = inject(ReglasService);

  readonly formula = input.required<Formula>();
  readonly listo = output<void>();

  protected readonly creando = signal<{ paso: string; nombre: string } | null>(null);
  protected readonly DECIMALES = [0, 1, 2, 3];
  protected readonly SOBRAN = [
    { corta: undefined, sube: undefined, t: 'Redondear' },
    { corta: true, sube: undefined, t: 'Cortar' },
    { corta: undefined, sube: true, t: 'Hacia arriba' },
  ];
  // El mismo número en cada forma, para ver la diferencia.
  protected readonly muestra = computed(() => `7.4216 queda en ${ajustar(7.4216, this.formula().decimales, this.formula())}`);
  private readonly orden = computed(() => this.editor.contenido().formulas.findIndex((f) => f.id === this.formula().id));
  private readonly buscar = computed(() => buscarAntes(this.editor.contenido().formulas, this.orden(), this.reglasService.fuente));
  private readonly tipos = computed(() => tiposPorPaso(this.formula(), this.buscar()));
  protected readonly esFecha = computed(() => this.tipos().at(-1) === 'fecha');
  protected readonly habiles = computed(() => conHabiles(this.formula()));
  protected readonly texto = computed(() => textoFormula(this.formula(), this.buscar()));
  protected readonly error = computed(() => {
    const e = this.editor.revision().formulas[this.formula().id] ?? '';
    return e.startsWith('Ya hay') ? e : '';
  });

  protected readonly pasos = computed(() =>
    this.formula().pasos.map((p, k) => {
      const antes = k ? (this.tipos()[k - 1] ?? 'numero') : null;
      const ops = antes ? (OPERACIONES[antes] ?? []) : [];
      const con = ops.find((o) => o.op === p.op)?.con;
      return {
        p,
        ops: ops.map((o) => ({ valor: o.op, etiqueta: o.t })),
        opciones: this.opcionesPara(p, (d) => (con ? d.tipo === con : puedeCalcularse(d))),
        elegido: p.dato || (p.numero ? NUMERO + p.numero : ''),
        soloFecha: con === 'fecha',
        error: p.dato || p.numero ? (this.editor.revision().pasos[p.id] ?? '') : '',
      };
    }),
  );

  private opcionesPara(p: PasoFormula, acepta: (d: Dato) => boolean): OpcionSelector[] {
    const propias = new Set(
      this.editor
        .contenido()
        .formulas.slice(this.orden())
        .map((f) => f.id),
    );
    return [
      ...(p.numero ? [{ valor: NUMERO + p.numero, etiqueta: conMiles(p.numero), grupo: 'Número' }] : []),
      ...this.opcionesService.para((d) => acepta(d) && !propias.has(d.id)),
    ];
  }

  protected readonly textoCrear = (t: string) => (Number.isNaN(this.numero(t)) ? 'Crear dato' : 'Usar el número');

  private numero(t: string): number {
    return aNumero(t.replace(/,/g, ''));
  }

  protected elegir(p: PasoFormula, v: string): void {
    this.cambiar(p.id, v.startsWith(NUMERO) ? { dato: '', numero: v.slice(NUMERO.length) } : { dato: v, numero: '' });
  }

  protected crear(p: PasoFormula, t: string): void {
    if (Number.isNaN(this.numero(t))) this.creando.set({ paso: p.id, nombre: t });
    else this.cambiar(p.id, { dato: '', numero: t.replace(/,/g, '') });
  }

  protected creado(d: Dato): void {
    const c = this.creando();
    this.creando.set(null);
    if (c && puedeCalcularse(d)) this.cambiar(c.paso, { dato: d.id, numero: '' });
  }

  protected operacion(p: PasoFormula, op: string): void {
    this.cambiar(p.id, { op: op as Operacion });
  }

  private cambiar(id: string, c: Partial<PasoFormula>): void {
    this.editor.cambiarPasos(this.formula().id, (l) => this.encajar(l.map((p) => (p.id === id ? { ...p, ...c } : p))));
  }

  // Si algo cambió de número a fecha, la operación siguiente pasa a una que sí se pueda hacer.
  private encajar(pasos: PasoFormula[]): PasoFormula[] {
    const l = pasos.map((p) => ({ ...p }));
    for (let k = 1; k < l.length; k++) {
      const antes = tiposPorPaso({ ...this.formula(), pasos: l.slice(0, k) }, this.buscar()).at(-1);
      const ops = antes ? (OPERACIONES[antes] ?? []) : [];
      if (ops.length && !ops.some((o) => o.op === l[k].op)) l[k].op = ops[0].op;
    }
    return l;
  }

  protected agregar(): void {
    const queda = this.tipos().at(-1) ?? 'numero';
    this.editor.cambiarPasos(this.formula().id, (l) => [...l, pasoNuevo(OPERACIONES[queda]?.[0].op ?? 'por')]);
  }

  protected quitar(id: string): void {
    this.editor.cambiarPasos(this.formula().id, (l) => this.encajar(l.filter((p) => p.id !== id)));
  }
}

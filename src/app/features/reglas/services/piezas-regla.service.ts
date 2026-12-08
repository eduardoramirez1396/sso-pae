import { computed, inject, Injectable, signal } from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { AlcancesService } from '@features/alcances/services/alcances.service';
import { SituacionesService } from '@features/situaciones/services/situaciones.service';
import { PiezaJalada } from '@shared/ui/jalar/jalar.model';
import { Dato } from '../models/dato.model';
import { Formula } from '../models/formula.model';
import { Condicion, ItemRegla, Toma } from '../models/regla.model';
import { condicionDe, pasoCon } from '../utils/conectar.util';
import { buscarAntes, idRegla, SITUACION, usados } from '../utils/contexto.util';
import { itemNuevo } from '../utils/item.util';
import { puedeCalcularse } from '../utils/revisar.util';
import { ultima } from '../utils/version.util';
import { DatosService } from './datos.service';
import { EditorReglaStore } from './editor-regla.store';
import { partes, unir } from '../utils/valor.util';
import { ReglasService } from './reglas.service';

// dato: entra en una condición o en una fórmula · situacion: una condición ya hecha · valor y formula: lo que toma el ítem.
export type TipoPieza = 'dato' | 'situacion' | 'valor' | 'formula';
export type PiezaRegla = PiezaJalada & { tipo: TipoPieza; icono: string; tambien?: string };
export type GrupoPiezas = 'datos' | 'reglas' | 'situaciones' | 'resultados';

const vacia = (c: Condicion) => !c.dato;
const sinValor = (t: Toma) => !t.valor && !t.formula;

// Las piezas con las que se arma una regla y qué pasa al soltarlas en cada lugar.
@Injectable()
export class PiezasReglaService {
  private readonly editor = inject(EditorReglaStore);
  private readonly datosService = inject(DatosService);
  private readonly reglasService = inject(ReglasService);
  private readonly situacionesService = inject(SituacionesService);
  private readonly alcancesService = inject(AlcancesService);
  private readonly interfazService = inject(InterfazService);

  // La condición que se acaba de poner, para seguir por su valor.
  readonly reciente = signal('');

  // Primero lo que más usan las otras reglas del proceso.
  private readonly usos = computed(() => {
    const m = new Map<string, number>();
    const r = this.editor.regla();
    // Las reglas del mismo proceso van antes que las de otros.
    for (const x of r ? this.reglasService.deProceso(r.proceso) : []) m.set(idRegla(x.codigo), 1);
    for (const x of r ? this.reglasService.deProceso(r.proceso) : [])
      for (const id of usados(ultima(x).contenido)) m.set(id, (m.get(id) ?? 0) + 1);
    return m;
  });

  readonly grupos = computed<{ id: GrupoPiezas; t: string; piezas: PiezaRegla[] }[]>(() => {
    const c = this.editor.contenido();
    const { salida } = c;
    const tabla = c.tipo === 'tabla';
    const buscar = this.editor.buscar();
    const sirve = (d: Dato | undefined): d is Dato => !!d && (tabla || puedeCalcularse(d));
    const porUso = (a: PiezaRegla, b: PiezaRegla) =>
      (this.usos().get(b.id) ?? 0) - (this.usos().get(a.id) ?? 0) || a.t.localeCompare(b.t, 'es');
    const pieza = (d: Dato, icono: string): PiezaRegla => ({ tipo: 'dato', id: d.id, t: d.nombre, icono });
    // En una cuenta solo se ofrece lo que puede entrar en ella.
    const cuenta = tabla ? undefined : (this.editor.formulaAbierta() ?? c.formula);
    const entra = (p: PiezaRegla) => !cuenta || !!this.conPaso(p, cuenta);
    const formulas = c.formulas.filter((f) => f.nombre.trim());
    const datos = this.datosService.lista().filter(sirve);
    const reglas = this.reglasService.elegibles(this.editor.codigo()).map((r) => buscar(idRegla(r.codigo)));
    const opciones = salida.tipo === 'lista' ? (salida.opciones ?? []) : salida.tipo === 'sino' ? ['Sí', 'No'] : [];
    const calculan = formulas.filter((f) => buscar(f.id)?.tipo === salida.tipo);
    return [
      {
        id: 'datos' as const,
        t: 'Datos',
        piezas: [...formulas.map((f) => pieza(buscar(f.id)!, 'calculadora')), ...datos.map((d) => pieza(d, 'lista')).sort(porUso)].filter(
          entra,
        ),
      },
      {
        id: 'reglas' as const,
        t: 'Otras reglas',
        piezas: reglas
          .filter(sirve)
          .map((d) => pieza(d, 'conexion'))
          .filter(entra)
          .sort(porUso),
      },
      {
        id: 'situaciones' as const,
        t: 'Si pasa…',
        piezas: !tabla
          ? []
          : this.situacionesService.lista().map((s) => ({
              tipo: 'situacion' as const,
              id: s.nombre,
              t: s.nombre,
              icono: this.alcancesService.de(s.alcance).icono,
              tambien: s.descripcion,
            })),
      },
      {
        id: 'resultados' as const,
        t: 'Respuestas',
        piezas: !tabla
          ? []
          : [
              ...opciones.map((o) => ({ tipo: 'valor' as const, id: o, t: o, icono: 'check' })),
              ...calculan.map((f) => ({ tipo: 'formula' as const, id: f.id, t: f.nombre, icono: 'calculadora' })),
            ],
      },
    ].filter((g) => g.piezas.length);
  });

  readonly enItem = (p: PiezaJalada) => ['dato', 'situacion', 'valor', 'formula'].includes(p.tipo);
  readonly enGeneral = (p: PiezaJalada) => p.tipo === 'valor' || p.tipo === 'formula';

  private readonly porFormula = new Map<string, (p: PiezaJalada) => boolean>();
  enFormula(id: string): (p: PiezaJalada) => boolean {
    if (!this.porFormula.has(id)) this.porFormula.set(id, (p) => !!this.conPaso(p, id));
    return this.porFormula.get(id)!;
  }

  soltarEnItem(p: PiezaJalada, item: string): void {
    const i = this.editor.contenido().items.find((x) => x.id === item);
    if (i) this.editor.cambiarItem(item, this.con(i, p));
  }

  soltarEnNuevo(p: PiezaJalada): void {
    const l = this.editor.contenido().items;
    const nuevo = this.con(itemNuevo(), p);
    // Lo especial se mira primero.
    this.editor.items(p.tipo === 'situacion' ? [nuevo, ...l] : [...l, nuevo]);
  }

  soltarEnGeneral(p: PiezaJalada): void {
    this.editor.cambiarToma(null, this.toma(p, this.editor.contenido()));
  }

  soltarEnFormula(p: PiezaJalada, id: string): void {
    const f = this.conPaso(p, id);
    if (!f) return;
    this.editor.cambiarFormula(id, { pasos: f.pasos });
    this.editor.formulaAbierta.set(id);
  }

  // Con un clic va al primer lugar que le falta.
  tocar(p: PiezaJalada): void {
    const c = this.editor.contenido();
    const abierta = this.editor.formulaAbierta() ?? (c.tipo === 'formula' ? c.formula : undefined);
    if (p.tipo === 'dato' && abierta && (c.tipo === 'formula' || this.conPaso(p, abierta))) {
      if (this.conPaso(p, abierta)) return this.soltarEnFormula(p, abierta);
      return this.interfazService.avisar(`${p.t} no entra en esa fórmula.`, 'aviso');
    }
    if (this.enGeneral(p)) {
      const i = c.items.find(sinValor);
      if (i) return this.soltarEnItem(p, i.id);
      if (sinValor(c)) return this.soltarEnGeneral(p);
      return this.interfazService.avisar('Todos los ítems ya tienen su valor. Jálalo al que quieras cambiar.', 'info');
    }
    const i = c.items.find((x) => x.condiciones.some(vacia));
    if (i) this.soltarEnItem(p, i.id);
    else this.soltarEnNuevo(p);
  }

  private con(i: ItemRegla, p: PiezaJalada): ItemRegla {
    if (this.enGeneral(p)) return { ...i, ...this.toma(p, i) };
    const d = p.tipo === 'situacion' ? this.datosService.dato(SITUACION) : this.editor.buscar()(p.id);
    if (!d) return i;
    const nueva = p.tipo === 'situacion' ? condicionDe(d, p.id) : condicionDe(d);
    this.reciente.set(nueva.id);
    const k = i.condiciones.findIndex(vacia);
    return { ...i, condiciones: k < 0 ? [...i.condiciones, nueva] : i.condiciones.map((c, x) => (x === k ? nueva : c)) };
  }

  // Si puede dar varias, la respuesta que se suelta se suma a las que ya tenía.
  private toma(p: PiezaJalada, antes: Toma): Toma {
    if (p.tipo === 'formula') return { valor: '', formula: p.id };
    const puestas = this.editor.contenido().salida.varias ? partes(antes.valor) : [];
    return { valor: unir([...new Set([...puestas, p.id])]), formula: undefined };
  }

  private conPaso(p: PiezaJalada, id: string): Formula | null {
    const { formulas } = this.editor.contenido();
    const k = formulas.findIndex((f) => f.id === id);
    if (p.tipo !== 'dato' || k < 0) return null;
    const buscar = buscarAntes(formulas, k, this.reglasService.fuente);
    const d = buscar(p.id);
    return d && puedeCalcularse(d) ? pasoCon(formulas[k], d, buscar) : null;
  }
}

import { computed, inject, Injectable, linkedSignal, signal } from '@angular/core';
import { CasosService } from '@features/reglas/services/casos.service';
import { CasosPegadosService } from '@features/reglas/services/casos-pegados.service';
import { coincide, columnaDe, Leido, leerDato, reconocerCaso, reconocerDatos } from '@features/reglas/utils/casos-hoja.util';
import { codigoRegla } from '@features/reglas/utils/contexto.util';
import { aNumero, conMiles, textoValor } from '@features/reglas/utils/valor.util';
import { Dato } from '@features/reglas/models/dato.model';
import { ContenidoRegla } from '@features/reglas/models/regla.model';
import { Resultado } from '@features/resultados/models/resultado.model';
import { ResultadosService } from '@features/resultados/services/resultados.service';
import { Lector } from '@features/resultados/utils/juntar.util';
import { ReglaCorrida, RespuestaCorrida } from '../models/corrida.model';
import { CorridasService } from './corridas.service';

export const MAXIMO = 100_000;
// Cuánto trabaja seguido antes de dejar respirar a la pantalla.
const TANDA = 40;
// Con más respuestas distintas, se dicen en una frase.
const POCAS = 8;
const SEPARA = '\u0001';

// Todo lo que nombra un resultado.
export const columnasDe = (r: Resultado): string[] => [...new Set([...r.por, ...r.suma, ...(r.solo ? [r.solo.dato] : [])])];

// Lo que una regla respondió a todas las filas.
export interface ReglaHecha {
  // Muchas filas reciben lo mismo: cada respuesta se guarda una vez.
  respuestas: RespuestaCorrida[];
  cual: Uint32Array;
  resumen: { texto: string; n: number }[];
  // Con muchas respuestas distintas, una frase en vez de contarlas.
  breve: string;
  // La columna del archivo que ya traía esa respuesta, o -1.
  archivo: number;
  // Cuántas filas se pudieron comparar con esa columna.
  comparadas: number;
  distintas: Set<number>;
  firma: string;
  base: unknown[];
}

// Todo un Excel por todas las reglas de un proceso. Sigue ahí al ir a ver una regla y volver.
@Injectable({ providedIn: 'root' })
export class CorridaHojaStore {
  private readonly corridasService = inject(CorridasService);
  private readonly pegadosService = inject(CasosPegadosService);
  private readonly casosService = inject(CasosService);
  private readonly resultadosService = inject(ResultadosService);

  readonly proceso = signal('');
  readonly pasos = computed(() => this.corridasService.pasos(this.proceso()));
  readonly reglas = computed(() => this.pasos().flatMap((p) => p.reglas));
  readonly resultados = computed(() => this.resultadosService.de(this.proceso()));
  // Lo que piden las reglas y lo que solo usa un resultado.
  readonly campos = computed(() => {
    const l = new Map(this.pasos().flatMap((p) => p.campos.map((d) => [d.id, d] as const)));
    for (const d of this.resultados().flatMap((r) => this.datosDeResultado(r))) if (!l.has(d.id)) l.set(d.id, d);
    return [...l.values()];
  });

  readonly hoja = computed(() => this.pegadosService.de(this.proceso()));
  readonly titulos = computed(() => this.hoja()?.[0] ?? []);
  readonly filas = computed(() => this.hoja()?.slice(1) ?? []);

  private readonly deQue = computed(() => ({ hoja: this.hoja(), proceso: this.proceso() }));
  // Qué columna trae cada dato: se reconoce por el título y se puede corregir.
  private readonly elegidas = linkedSignal<unknown, Record<string, number>>({ source: this.deQue, computation: () => ({}) });
  private readonly reconocidas = computed(() => reconocerDatos(this.titulos(), this.campos()));
  readonly columnas = computed(() => ({ ...this.reconocidas().datos, ...this.elegidas() }));
  // Las que conviene que alguien mire: se reconocieron por parecido o las eligió la persona.
  readonly porElegir = computed(() => new Set([...this.reconocidas().parecidos, ...Object.keys(this.elegidas())]));
  // Lo que el archivo no trae y es igual para todos.
  readonly fijos = linkedSignal<unknown, Record<string, string>>({ source: this.proceso, computation: () => ({}) });
  readonly caso = computed(() => reconocerCaso(this.titulos(), Object.values(this.columnas())));

  readonly hechas = linkedSignal<unknown, Map<string, ReglaHecha>>({ source: this.deQue, computation: () => new Map() });
  readonly hechasVan = computed(() => this.reglas().filter((r) => this.hechas().has(r.codigo)).length);
  readonly corriendo = signal(false);
  readonly elegida = linkedSignal<unknown, string>({ source: this.deQue, computation: () => '' });

  // La fila abierta de un resultado.
  readonly abierta = linkedSignal<unknown, string>({ source: this.deQue, computation: () => '' });

  // Lo que se arrastró estando en otra parte de la corrida.
  readonly soltados = signal<File[]>([]);

  private vuelta = 0;

  // Con archivos los abre; sin ellos, deja elegir otro.
  traer(l: File[] = []): void {
    this.soltados.set(l);
    this.pegar(null);
  }

  pegar(filas: string[][] | null): void {
    this.pegadosService.fijar(this.proceso(), filas);
  }

  elegirColumna(dato: string, k: number): void {
    this.elegidas.update((m) => ({ ...m, [dato]: k }));
  }

  fijar(dato: string, valor: string): void {
    this.fijos.update((m) => ({ ...m, [dato]: valor }));
  }

  detener(): void {
    this.vuelta++;
    this.corriendo.set(false);
  }

  // Solo se vuelven a correr las reglas a las que les cambió algo.
  async correr(): Promise<void> {
    const esta = ++this.vuelta;
    if (!this.filas().length) return this.corriendo.set(false);
    const base = [this.hoja(), this.reglas()];
    const columnas = this.columnas();
    const fijos = this.fijos();
    this.corriendo.set(true);
    for (const r of this.enOrden()) {
      const firma = r.pide.map((d) => (columnas[d.id] >= 0 ? `#${columnas[d.id]}` : (fijos[d.id] ?? ''))).join(SEPARA);
      const antes = this.hechas().get(r.codigo);
      if (antes?.firma === firma && antes.base.every((x, k) => x === base[k])) continue;
      const h = await this.hacer(r, esta);
      if (!h) return;
      this.hechas.update((m) => new Map(m).set(r.codigo, { ...h, firma, base }));
    }
    this.corriendo.set(false);
  }

  // Lo que no es una regla: viene en el archivo o se escribe.
  datosDeResultado(r: Resultado): Dato[] {
    return columnasDe(r).flatMap((id) => (codigoRegla(id) ? [] : (this.resultadosService.columna(id) ?? [])));
  }

  // Con cuáles se puede empezar: lo que piden vino en el archivo y no suman dos veces lo mismo.
  readonly salen = computed(() =>
    this.resultados().filter((r) => this.datosDeResultado(r).every((d) => this.origen(d.id)) && !this.repite(r)),
  );

  // Si el mismo caso viene en muchas filas que para ese resultado son iguales, la suma sale de más.
  // Pasa, por ejemplo, con un archivo que trae cada colegio una vez por alimento.
  repite(r: Resultado): boolean {
    const reglas = new Set(columnasDe(r).map(codigoRegla));
    const pide = [...this.datosDeResultado(r), ...this.reglas().flatMap((x) => (reglas.has(x.codigo) ? x.pide : []))];
    const columnas = new Set([this.caso(), ...pide.map((d) => this.columnas()[d.id])].filter((k) => k >= 0));
    const filas = this.filas();
    if (!(this.caso() >= 0) || filas.length < 2) return false;
    const vistas = new Set(filas.map((f) => [...columnas].map((k) => f[k]).join(SEPARA)));
    return vistas.size < filas.length / 2;
  }

  // De dónde sale lo que lee esa columna. Nada, si todavía no se sabe.
  origen(id: string): unknown {
    const codigo = codigoRegla(id);
    if (codigo) return this.hechas().get(codigo);
    const k = this.columnas()[id];
    return k >= 0 ? `#${k}` : this.fijos()[id] || undefined;
  }

  lector(id: string): Lector {
    const h = this.hechas().get(codigoRegla(id));
    if (h) return (k) => h.respuestas[h.cual[k]].valor;
    const d = this.resultadosService.columna(id)!;
    const c = this.columnas()[id];
    const fijo = this.fijos()[id] ?? '';
    if (!(c >= 0)) return () => fijo;
    const filas = this.filas();
    const leidos = new Map<string, string>();
    return (k) => {
      const t = filas[k][c];
      let v = leidos.get(t);
      if (v === undefined) leidos.set(t, (v = leerDato(d, t).valor));
      return v;
    };
  }

  nombre(k: number): string {
    return this.filas()[k][this.caso()] || `Fila ${k + 1}`;
  }

  // Guarda la fila como un caso de esa regla, para ver paso a paso por qué respondió eso.
  comoCaso(r: ReglaCorrida, k: number): string {
    return this.casosService.conDatos(r.codigo, this.datosDe(r, this.filas()[k]), this.nombre(k)).id;
  }

  // Primero las que necesita un resultado: es lo que se mira al abrir.
  private enOrden(): ReglaCorrida[] {
    const antes = new Set(this.resultados().flatMap(columnasDe).map(codigoRegla));
    return [...this.reglas()].sort((a, b) => Number(antes.has(b.codigo)) - Number(antes.has(a.codigo)));
  }

  // Los datos de una fila que necesita esa regla, ya leídos.
  private datosDe(r: ReglaCorrida, fila: string[]): Record<string, string> {
    const leido = (d: Dato) => (this.columnas()[d.id] >= 0 ? leerDato(d, fila[this.columnas()[d.id]]).valor : (this.fijos()[d.id] ?? ''));
    return Object.fromEntries(r.pide.map((d) => [d.id, leido(d)]).filter(([, v]) => v));
  }

  private async hacer(r: ReglaCorrida, esta: number): Promise<Omit<ReglaHecha, 'firma' | 'base'> | null> {
    const filas = this.filas();
    const columnas = this.columnas();
    const trae = r.pide.filter((d) => columnas[d.id] >= 0).map((d) => ({ d, k: columnas[d.id], leidos: new Map<string, Leido>() }));
    const iguales = Object.fromEntries(r.pide.filter((d) => !(columnas[d.id] >= 0)).map((d) => [d.id, this.fijos()[d.id] ?? '']));
    const vienen = trae.map((x) => x.d.id);
    const respuestas: RespuestaCorrida[] = [];
    const vistas = new Map<string, number>();
    const cual = new Uint32Array(filas.length);

    const { salida, nombre } = r.contenido;
    const propia = r.contenido.tipo === 'parametro' ? -1 : columnaDe(this.titulos(), salida.nombre, nombre);
    const archivo = Object.values(columnas).includes(propia) ? -1 : propia;
    const distintas = new Set<number>();
    let comparadas = 0;
    const igualQue = new Map<string, boolean>();

    const responder = (fila: string[]): RespuestaCorrida => {
      const datos: Record<string, string> = { ...iguales };
      for (const { d, k, leidos } of trae) {
        let x = leidos.get(fila[k]);
        if (!x) leidos.set(fila[k], (x = leerDato(d, fila[k])));
        if (x.error) return { texto: x.error, valor: '', mensaje: '', falta: x.error, version: null };
        datos[d.id] = x.valor;
      }
      return this.corridasService.responder(r, datos, vienen);
    };

    let pausa = performance.now() + TANDA;
    for (let i = 0; i < filas.length; i++) {
      const clave = trae.map((x) => filas[i][x.k]).join(SEPARA);
      let n = vistas.get(clave);
      if (n === undefined) {
        vistas.set(clave, (n = respuestas.length));
        respuestas.push(responder(filas[i]));
      }
      cual[i] = n;
      if (archivo >= 0 && filas[i][archivo] && respuestas[n].valor) {
        const par = n + SEPARA + filas[i][archivo];
        let bien = igualQue.get(par);
        if (bien === undefined) igualQue.set(par, (bien = coincide(salida, filas[i][archivo], respuestas[n].valor, respuestas[n].texto)));
        comparadas++;
        if (!bien) distintas.add(i);
      }
      if (performance.now() > pausa) {
        await new Promise((ok) => setTimeout(ok));
        if (esta !== this.vuelta) return null;
        pausa = performance.now() + TANDA;
      }
    }

    const cuentas = new Uint32Array(respuestas.length);
    for (const n of cual) cuentas[n]++;
    const porTexto = new Map<string, number>();
    respuestas.forEach((x, n) => porTexto.set(x.texto, (porTexto.get(x.texto) ?? 0) + cuentas[n]));
    const resumen = [...porTexto].map(([texto, n]) => ({ texto, n })).sort((a, b) => b.n - a.n);
    return {
      respuestas,
      cual,
      resumen,
      breve: resumen.length > POCAS ? enBreve(r.contenido, respuestas, cuentas) : '',
      archivo,
      comparadas,
      distintas,
    };
  }
}

// Lo que se calcula se suma. Lo que sale de una tabla, como un precio o un plazo, va de tanto a tanto.
function enBreve({ salida, valor, formula, items }: ContenidoRegla, respuestas: RespuestaCorrida[], cuentas: Uint32Array): string {
  if (salida.tipo !== 'numero') return `${new Set(respuestas.map((x) => x.texto)).size} respuestas distintas`;
  const l = respuestas.map((x) => aNumero(x.valor));
  const calcula = [{ valor, formula }, ...items].every((x) => x.formula || !aNumero(x.valor));
  if (calcula) {
    const suma = l.reduce((t, x, n) => t + (x || 0) * cuentas[n], 0);
    return `Suman ${textoValor(salida, String(Math.round(suma * 100) / 100))}`;
  }
  const hay = l.filter((x) => !Number.isNaN(x));
  if (!hay.length) return '';
  const [menor, mayor] = hay.reduce(([a, b], x) => [Math.min(a, x), Math.max(b, x)], [Infinity, -Infinity]);
  return `De ${conMiles(String(menor))} a ${textoValor(salida, String(mayor))}`;
}

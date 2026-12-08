import { computed, DestroyRef, effect, inject, Injectable, linkedSignal, signal, untracked } from '@angular/core';
import { Dato } from '../models/dato.model';
import { CasoLeido, coincide, leerCasos, mismoValor, reconocer } from '../utils/casos-hoja.util';
import { NORMAL, SITUACION } from '../utils/contexto.util';
import { aNumero, partes } from '../utils/valor.util';
import { CasosPegadosService } from './casos-pegados.service';
import { EditorReglaStore } from './editor-regla.store';
import { PruebaReglaStore, Respuesta } from './prueba-regla.store';

export const MAXIMO = 5000;
// Cuánto trabaja seguido antes de dejar respirar a la pantalla.
const TANDA = 40;

export interface Contestado {
  texto: string;
  valor: string;
  // El ítem que cumplió.
  porque: string;
}

export interface FilaProbada {
  k: number;
  caso: CasoLeido;
  error: string;
  hoy?: Contestado;
  ahora?: Contestado;
  // En qué cambia: sube, baja o de qué a qué. Vacío si recibe lo mismo.
  cambio: string;
  // Solo si el archivo dice qué debía responder.
  bien?: boolean;
}

// Los casos de un Excel, uno por fila: qué responde la regla a cada uno y en qué cambia frente a hoy.
@Injectable()
export class MuchosCasosStore {
  private readonly editor = inject(EditorReglaStore);
  private readonly prueba = inject(PruebaReglaStore);
  private readonly pegadosService = inject(CasosPegadosService);

  readonly campos = computed<Dato[]>(() => {
    const l = this.prueba.previstas().map((s) => s.nombre);
    const situacion: Dato = { id: SITUACION, nombre: 'Situación', tipo: 'lista', varias: true, opciones: [NORMAL, ...l] };
    return [...this.prueba.campos(), ...(l.length ? [situacion] : [])];
  });

  readonly hoja = computed(() => this.pegadosService.de(this.editor.codigo()));
  readonly titulos = computed(() => this.hoja()?.[0] ?? []);
  private readonly filas = computed(() => this.hoja()?.slice(1) ?? []);
  readonly total = computed(() => this.filas().length);
  readonly demasiados = computed(() => this.total() > MAXIMO);
  // Qué columna trae cada dato: se reconoce por el título y se puede corregir.
  private readonly reconocido = computed(() => reconocer(this.titulos(), this.campos(), this.editor.contenido().salida));
  readonly mapa = linkedSignal(() => this.reconocido());
  // Los que la regla necesita y ninguna columna se llama igual. El lugar y la situación son opcionales.
  readonly porElegir = computed(() => {
    const { datos, parecidos } = this.reconocido();
    const necesita = new Set(this.prueba.datos().map((d) => d.id));
    return this.campos().filter((c) => parecidos.includes(c.id) || (necesita.has(c.id) && datos[c.id] < 0));
  });
  readonly sinUsar = computed(() => {
    const { datos, caso, espera } = this.mapa();
    const usadas = new Set([...Object.values(datos), caso, espera]);
    return this.titulos().flatMap((t, k) => (t && !usadas.has(k) ? [{ t, k }] : []));
  });
  private readonly leidos = computed(() => (this.demasiados() ? [] : leerCasos(this.filas(), this.mapa(), this.campos())));

  readonly hechos = signal(0);
  readonly probadas = signal<FilaProbada[]>([]);
  readonly listo = computed(() => this.total() > 0 && this.probadas().length === this.total());

  private vuelta = 0;

  constructor() {
    this.prueba.compara.set(true);
    effect(() => {
      if (!this.editor.version()) return;
      const l = this.leidos();
      this.editor.contenido();
      this.prueba.deHoy();
      untracked(() => void this.probar(l));
    });
    inject(DestroyRef).onDestroy(() => this.vuelta++);
  }

  pegar(filas: string[][] | null): void {
    this.pegadosService.fijar(this.editor.codigo(), filas);
  }

  elegirColumna(dato: string, k: number): void {
    this.mapa.update((m) => ({ ...m, datos: { ...m.datos, [dato]: k }, caso: m.caso === k ? -1 : m.caso }));
  }

  private async probar(l: CasoLeido[]): Promise<void> {
    const esta = ++this.vuelta;
    this.hechos.set(0);
    this.probadas.set([]);
    const r: FilaProbada[] = [];
    while (r.length < l.length) {
      const fin = performance.now() + TANDA;
      while (r.length < l.length && performance.now() < fin) r.push(this.fila(l[r.length], r.length));
      this.hechos.set(r.length);
      await new Promise((ok) => setTimeout(ok));
      if (esta !== this.vuelta) return;
    }
    this.probadas.set(r);
  }

  private fila(caso: CasoLeido, k: number): FilaProbada {
    const error = Object.values(caso.errores)[0] ?? '';
    if (error) return { k, caso, error, cambio: '' };
    const { [SITUACION]: dichas = '', ...datos } = caso.datos;
    const pasan = [...new Set([...this.prueba.activas(datos), ...partes(dichas)])].filter((s) => s !== NORMAL);
    const x = this.prueba.comparar(datos, pasan);
    const ahora = this.contestado(x.ahora);
    const hoy = x.hoy && this.contestado(x.hoy);
    const { salida } = x.ahora.contenido;
    return {
      k,
      caso,
      error,
      hoy,
      ahora,
      cambio: hoy ? this.cambio(hoy, ahora, x.hoy!.contenido.salida.tipo === salida.tipo) : '',
      ...(caso.espera ? { bien: coincide(salida, caso.espera, ahora.valor, ahora.texto) } : {}),
    };
  }

  private contestado(x: Respuesta): Contestado {
    const { falta, item, valor } = x.r;
    return { texto: falta || this.prueba.texto(x), valor, porque: item ? `ítem ${item}` : '' };
  }

  private cambio(hoy: Contestado, ahora: Contestado, mismoTipo: boolean): string {
    const { salida } = this.editor.contenido();
    if (hoy.texto === ahora.texto || (mismoTipo && mismoValor(salida, hoy.valor, ahora.valor) && !!hoy.valor)) return '';
    if (mismoTipo && hoy.valor && ahora.valor) {
      if (salida.tipo === 'numero') return aNumero(ahora.valor) > aNumero(hoy.valor) ? 'Sube' : 'Baja';
      if (salida.tipo === 'fecha') return ahora.valor > hoy.valor ? 'Se atrasa' : 'Se adelanta';
    }
    const medida = salida.tipo === 'numero' || salida.tipo === 'fecha' || salida.tipo === 'texto';
    if (medida && !hoy.valor && ahora.valor) return 'Ahora sí responde';
    if (medida && hoy.valor && !ahora.valor) return 'Ya no responde';
    return medida && salida.tipo === 'texto' ? 'Otro texto' : `${hoy.texto} → ${ahora.texto}`;
  }
}

import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ExportadorService } from '@core/exportar/exportador.service';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { PegaHoja } from '@shared/ui/pega-hoja/pega-hoja';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { CasosService } from '../../services/casos.service';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { Contestado, FilaProbada, MAXIMO, MuchosCasosStore } from '../../services/muchos-casos.store';
import { PruebaReglaStore } from '../../services/prueba-regla.store';
import { ReglasService } from '../../services/reglas.service';
import { ESPERA } from '../../utils/casos-hoja.util';
import { SITUACION } from '../../utils/contexto.util';
import { aNumero, conMiles, textoValor } from '../../utils/valor.util';
import { ultima } from '../../utils/version.util';

const PASO = 100;
const LISTA = new Intl.ListFormat('es');

type Filtro = { id: string; t: string; n: number; cumple: (f: FilaProbada) => boolean };

const suma = (l: (Contestado | undefined)[]) => l.reduce((n, x) => n + (aNumero(x?.valor ?? '') || 0), 0);

@Component({
  selector: 'app-probar-casos',
  imports: [Encabezado, Icono, PegaHoja, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './probar-casos.html',
  providers: [EditorReglaStore, PruebaReglaStore, MuchosCasosStore],
})
export class ProbarCasos {
  protected readonly editor = inject(EditorReglaStore);
  protected readonly prueba = inject(PruebaReglaStore);
  protected readonly casos = inject(MuchosCasosStore);
  private readonly casosService = inject(CasosService);
  private readonly reglasService = inject(ReglasService);
  private readonly exportadorService = inject(ExportadorService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly codigo = input.required<string>();

  protected readonly MAXIMO = conMiles(String(MAXIMO));
  protected readonly ESPERA = ESPERA;
  protected readonly miles = (n: number) => conMiles(String(n));

  protected readonly necesita = computed(() => LISTA.format(this.prueba.datos().map((d) => d.nombre)));
  protected readonly sinUsar = computed(() => LISTA.format(this.casos.sinUsar().map((x) => x.t)));
  protected readonly columnas = computed(() => this.casos.campos().filter((c) => this.casos.mapa().datos[c.id] >= 0));
  protected readonly conEspera = computed(() => this.casos.mapa().espera >= 0);

  // Solo se ofrece ver lo que hay: los que cambian, en qué cambian, los que no coinciden y los que traen un dato mal.
  protected readonly filtros = computed<Filtro[]>(() => {
    const l = this.casos.probadas();
    const cambios = new Map<string, number>();
    for (const f of l) if (f.cambio) cambios.set(f.cambio, (cambios.get(f.cambio) ?? 0) + 1);
    const de = (id: string, t: string, cumple: Filtro['cumple']): Filtro => ({ id, t, n: l.filter(cumple).length, cumple });
    return [
      de('todos', 'Todos', () => true),
      ...(this.prueba.deHoy() ? [de('cambian', 'Cambian', (f) => !!f.cambio)] : []),
      ...(cambios.size > 1
        ? [...cambios]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([c, n]): Filtro => ({ id: `cambio:${c}`, t: c, n, cumple: (f) => f.cambio === c }))
        : []),
      ...(this.conEspera() ? [de('mal', 'No coinciden', (f) => f.bien === false)] : []),
      de('error', 'Con un dato mal', (f) => !!f.error),
    ].filter((x) => x.id !== 'error' || x.n);
  });
  // Primero se ve lo que hay que mirar.
  protected readonly filtro = linkedSignal(() => {
    const hay = (id: string) => this.filtros().find((f) => f.id === id)?.n;
    return ['cambian', 'mal'].find(hay) ?? 'todos';
  });
  protected readonly filas = computed(() => this.casos.probadas().filter(this.filtros().find((f) => f.id === this.filtro())!.cumple));
  protected readonly cuantas = linkedSignal({ source: this.filas, computation: () => PASO });
  protected readonly visibles = computed(() => this.filas().slice(0, this.cuantas()));

  // Con dinero, lo primero que se pregunta es cuánto más o cuánto menos se paga en total.
  protected readonly dinero = computed(() => {
    const { salida } = this.editor.contenido();
    const l = this.casos.probadas();
    if (!this.prueba.deHoy() || salida.tipo !== 'numero' || salida.unidad !== 'soles' || !l.some((f) => f.cambio)) return null;
    const [hoy, ahora] = [suma(l.map((f) => f.hoy)), suma(l.map((f) => f.ahora))];
    const t = (n: number) => textoValor(salida, n.toFixed(2));
    return { hoy: t(hoy), ahora: t(ahora), diferencia: t(Math.abs(ahora - hoy)), sube: ahora > hoy, igual: Math.abs(ahora - hoy) < 0.005 };
  });

  constructor() {
    effect(() => this.editor.codigo.set(this.codigo()));
    effect(() => {
      const r = this.reglasService.regla(this.codigo());
      if (!r) return void this.router.navigate(['/procesos'], { replaceUrl: true });
      const { tipo, manda } = ultima(r).contenido;
      // Un valor para todos no tiene casos.
      if (tipo === 'parametro' && !manda) return void this.router.navigate(['/reglas', r.codigo], { replaceUrl: true });
      const nombre = this.reglasService.nombre(r);
      this.interfazService.fijar('Probar muchos casos', [
        { t: 'Procesos', url: '/procesos' },
        { t: nombre, url: `/reglas/${r.codigo}` },
        { t: 'Probar muchos casos' },
      ]);
    });
  }

  // Las columnas que todavía no son otro dato.
  protected opciones(dato: string): OpcionSelector[] {
    const { datos } = this.casos.mapa();
    const deOtro = new Set(Object.entries(datos).flatMap(([id, k]) => (id === dato ? [] : [k])));
    return this.casos.titulos().flatMap((t, k) => (t && !deOtro.has(k) ? [{ valor: String(k), etiqueta: t }] : []));
  }

  // Lleva los casos que la regla ya tiene, para que se vea cómo se llena.
  protected plantilla(): void {
    const campos = this.casos.campos();
    const escrito = (id: string, v: string) => {
      const c = campos.find((x) => x.id === id)!;
      return c.tipo === 'numero' ? v : textoValor(c, v);
    };
    this.exportadorService.csv(
      `Casos de ${this.codigo()}`,
      ['Caso', ...campos.map((c) => c.nombre), ESPERA],
      this.casosService.de(this.codigo()).map((x) => [x.nombre, ...campos.map((c) => escrito(c.id, x.datos[c.id] ?? '')), '']),
    );
  }

  protected descargar(): void {
    const { salida } = this.editor.contenido();
    const hoy = !!this.prueba.deHoy();
    const celda = (x?: Contestado) => (salida.tipo === 'numero' && x?.valor ? x.valor : (x?.texto ?? ''));
    const { datos } = this.casos.mapa();
    this.exportadorService.csv(
      `Prueba de ${this.codigo()}`,
      [
        'Caso',
        ...this.columnas().map((c) => c.nombre),
        ...(hoy ? ['Hoy', 'Con el cambio', 'Cambia'] : [salida.nombre]),
        ...(this.conEspera() ? [ESPERA, 'Coincide'] : []),
        'Ítem',
      ],
      this.filas().map((f) => [
        f.caso.nombre,
        ...this.columnas().map((c) => this.casos.hoja()![f.k + 1][datos[c.id]]),
        ...(hoy ? [celda(f.hoy), celda(f.ahora), f.error ? '' : f.cambio || 'No'] : [celda(f.ahora)]),
        ...(this.conEspera() ? [f.caso.espera, f.bien === undefined ? '' : f.bien ? 'Sí' : 'No'] : []),
        f.error || f.ahora!.porque.replace('ítem ', ''),
      ]),
    );
  }

  // Se abre en la regla, donde se ve paso a paso por qué respondió eso.
  protected ver(f: FilaProbada): void {
    const { [SITUACION]: _s, ...datos } = f.caso.datos;
    const igual = (a: Record<string, string>) =>
      JSON.stringify(
        Object.entries(a)
          .filter(([, v]) => v)
          .sort(),
      );
    const ya = this.casosService.de(this.codigo()).find((c) => igual(c.datos) === igual(datos));
    const { id } = ya ?? this.casosService.agregar(this.codigo(), { datos }, f.caso.nombre.slice(0, 40));
    void this.router.navigate(['/reglas', this.codigo()], { queryParams: { caso: id } });
  }

  protected celda(f: FilaProbada, dato: string): string {
    return this.casos.hoja()![f.k + 1][this.casos.mapa().datos[dato]];
  }

  protected mas(): void {
    this.cuantas.update((n) => n + PASO * 5);
  }
}

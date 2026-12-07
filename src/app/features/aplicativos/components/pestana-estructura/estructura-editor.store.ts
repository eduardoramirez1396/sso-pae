import { computed, inject, Injectable, signal, Signal } from '@angular/core';
import { reordenar } from '@shared/utils/reordenar.util';
import { EstadoRecurso, ModuloApp } from '../../models/estructura.model';
import { ConsultaAplicativosService } from '../../services/consulta-aplicativos.service';
import { EdicionAplicativoService } from '../../services/edicion-aplicativo.service';
import { PerfilesService } from '../../services/perfiles.service';
import { accionesDe, contarOpciones, elementoEn, filasDe, listaDe, resolver, subopciones } from '../../utils/estructura.util';
import { NOMBRE_NIVEL } from './nivel.data';
import { Nivel } from './nodo.model';

export interface HijoNodo {
  ruta: string;
  codigo: string;
  nombre: string;
  estado: EstadoRecurso;
  tipo: Exclude<Nivel, 'app'>;
}

@Injectable()
export class EstructuraEditorStore {
  private readonly edicionAplicativoService = inject(EdicionAplicativoService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly perfilesService = inject(PerfilesService);

  private readonly fuente = signal<Signal<string> | null>(null);
  readonly app = computed(() => this.fuente()?.() ?? '');
  readonly colapsados = signal<Set<string>>(new Set());
  readonly sel = signal('');
  readonly modo = signal<'ver' | 'editar' | 'agregar'>('ver');
  /** En una opción se puede agregar una subopción o acciones. */
  readonly agregarQue = signal<'opcion' | 'accion'>('opcion');
  readonly borrando = signal(false);
  readonly soloVer = computed(() => this.consultaAplicativosService.deBaja(this.app()));
  readonly mods = computed(() => this.edicionAplicativoService.estructura(this.app()));
  readonly cambios = computed(() => this.edicionAplicativoService.cambios(this.app()));
  readonly nombreApp = computed(() => this.consultaAplicativosService.cliente(this.app())?.nombre ?? this.app());
  readonly info = computed(() => {
    const r = this.sel();
    const mods = this.mods();
    const res = r ? resolver(mods, r) : undefined;
    const ok = !!res?.completa;
    const mod = ok ? res!.modulo : undefined;
    const op = ok ? res!.cadena.at(-1) : undefined;
    const ac = ok ? res!.accion : undefined;
    const nivel: Nivel = ac ? 'accion' : op ? 'opcion' : mod ? 'modulo' : 'app';
    const item = ac ?? op ?? mod;
    const base = nivel === 'app' ? '' : r;
    const hijos: HijoNodo[] =
      nivel === 'app'
        ? mods.map((x) => ({ ruta: x.codigo, codigo: x.codigo, nombre: x.nombre, estado: x.estado, tipo: 'modulo' as const }))
        : nivel === 'modulo'
          ? mod!.opciones.map((x) => ({
              ruta: `${r}/${x.codigo}`,
              codigo: x.codigo,
              nombre: x.nombre,
              estado: x.estado,
              tipo: 'opcion' as const,
            }))
          : nivel === 'opcion'
            ? [
                ...subopciones(op!).map((x) => ({
                  ruta: `${r}/${x.codigo}`,
                  codigo: x.codigo,
                  nombre: x.nombre,
                  estado: x.estado,
                  tipo: 'opcion' as const,
                })),
                ...op!.acciones.map((x) => ({
                  ruta: `${r}/${x.codigo}`,
                  codigo: x.codigo,
                  nombre: x.nombre,
                  estado: x.estado,
                  tipo: 'accion' as const,
                })),
              ]
            : [];
    const filas = mod ? filasDe(mod).filter((f) => nivel === 'modulo' || f.ruta === r || f.ruta.startsWith(r + '/')) : [];
    const nAcc = filas.reduce((n, f) => n + f.opcion.acciones.length, 0);
    const resumen =
      nivel === 'app'
        ? `${mods.length} módulos · ${contarOpciones(mods)} opciones · ${accionesDe(mods).length} acciones`
        : nivel === 'modulo'
          ? `${filas.length} opciones · ${nAcc} acciones`
          : nivel === 'opcion'
            ? filas.length > 1 || nAcc
              ? `${filas.length - 1} subopciones · ${nAcc} acciones`
              : 'Sin acciones: el permiso es entrar a la opción.'
            : '';
    const perfiles = this.perfilesService
      .catalogo()
      .filter((p) => p.app === this.app() && (p.permisos ?? []).some((x) => !base || x === base || x.startsWith(base + '/')))
      .map((p) => p.nombre);
    const cadena = ok ? res!.cadena : [];
    const padresApagados =
      mod?.estado === 'inactivo' || cadena.slice(0, nivel === 'accion' ? undefined : -1).some((o) => o.estado === 'inactivo');
    return {
      nivel,
      nombre: item?.nombre ?? this.nombreApp(),
      codigo: item?.codigo ?? '',
      estado: (item?.estado ?? 'activo') as EstadoRecurso,
      apagado: (nivel === 'opcion' || nivel === 'accion') && padresApagados,
      camino: [this.nombreApp(), mod?.nombre, ...cadena.map((o) => o.nombre), ac?.nombre].filter(Boolean).join(' › '),
      profundidad: cadena.length,
      hijos,
      resumen,
      perfiles,
    };
  });

  conectar(app: Signal<string>): void {
    this.fuente.set(app);
  }

  hermanosDe(mods: ModuloApp[], ruta: string): { codigo: string; nombre: string; estado: EstadoRecurso }[] {
    return listaDe(mods, ruta) ?? [];
  }

  nivelDe(mods: ModuloApp[], ruta: string): Nivel {
    const r = resolver(mods, ruta);
    return r.accion ? 'accion' : r.cadena.length ? 'opcion' : r.modulo ? 'modulo' : 'app';
  }

  moverA(origen: string, destino: string, antes: boolean): void {
    const actual = this.hermanosDe(this.mods(), origen);
    const i = actual.findIndex((x) => x.codigo === origen.split('/').pop());
    const j = actual.findIndex((x) => x.codigo === destino.split('/').pop());
    if (i < 0 || j < 0) return;
    const nueva = reordenar(actual, i, j, antes);
    if (nueva.every((x, k) => x === actual[k])) return;
    const nivel = this.nivelDe(this.mods(), origen);
    this.edicionAplicativoService.modificar(
      this.app(),
      `movió ${NOMBRE_NIVEL[nivel].toLowerCase()} ${actual[i].nombre} ${antes ? 'antes de' : 'después de'} ${actual[j].nombre}`,
      (mods) => {
        const l = this.hermanosDe(mods, origen);
        const r = reordenar(l, i, j, antes);
        l.splice(0, l.length, ...r);
      },
    );
    this.sel.set(origen);
  }

  elegir(ruta: string): void {
    this.sel.set(ruta);
    this.modo.set('ver');
    this.borrando.set(false);
  }

  agregar(que: 'opcion' | 'accion'): void {
    this.agregarQue.set(que);
    this.modo.set('agregar');
  }

  buscar(mods: ModuloApp[], ruta: string): { nombre: string; estado: EstadoRecurso } | undefined {
    return elementoEn(mods, ruta);
  }
}

import { computed, inject, Injectable, signal, Signal } from '@angular/core';
import { reordenar } from '@shared/utils/reordenar.util';
import { EstadoRecurso, ModuloApp } from '../../models/estructura.model';
import { ConsultaAplicativosService } from '../../services/consulta-aplicativos.service';
import { EdicionAplicativoService } from '../../services/edicion-aplicativo.service';
import { PerfilesService } from '../../services/perfiles.service';
import { rutasDe } from '../../utils/estructura.util';
import { NOMBRE_NIVEL } from './nivel.data';
import { Nivel } from './nodo.model';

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
  readonly borrando = signal(false);
  readonly soloVer = computed(() => this.consultaAplicativosService.deBaja(this.app()));
  readonly mods = computed(() => this.edicionAplicativoService.estructura(this.app()));
  readonly cambios = computed(() => this.edicionAplicativoService.cambios(this.app()));
  readonly nombreApp = computed(() => this.consultaAplicativosService.cliente(this.app())?.nombre ?? this.app());
  readonly info = computed(() => {
    const r = this.sel();
    const mods = this.mods();
    const [m, o, a] = r ? r.split('/') : [];
    const mod = m ? mods.find((x) => x.codigo === m) : undefined;
    const op = o ? mod?.opciones.find((x) => x.codigo === o) : undefined;
    const ac = a ? op?.acciones.find((x) => x.codigo === a) : undefined;
    const nivel: Nivel = ac ? 'accion' : op ? 'opcion' : mod ? 'modulo' : 'app';
    const item = ac ?? op ?? mod;
    const base = nivel === 'app' ? '' : r;
    const hijos =
      nivel === 'app'
        ? mods.map((x) => ({ ruta: x.codigo, codigo: x.codigo, nombre: x.nombre, estado: x.estado }))
        : nivel === 'modulo'
          ? mod!.opciones.map((x) => ({ ruta: `${m}/${x.codigo}`, codigo: x.codigo, nombre: x.nombre, estado: x.estado }))
          : nivel === 'opcion'
            ? op!.acciones.map((x) => ({ ruta: `${m}/${o}/${x.codigo}`, codigo: x.codigo, nombre: x.nombre, estado: x.estado }))
            : [];
    const rutas = rutasDe(mods).filter((x) => !base || x === base || x.startsWith(base + '/'));
    const resumen =
      nivel === 'app'
        ? `${mods.length} módulos · ${rutas.length} acciones`
        : nivel === 'modulo'
          ? `${mod!.opciones.length} opciones · ${rutas.length} acciones`
          : nivel === 'opcion'
            ? `${rutas.length} acciones`
            : '';
    const perfiles = this.perfilesService
      .catalogo()
      .filter((p) => p.app === this.app() && (p.permisos ?? []).some((x) => !base || x === base || x.startsWith(base + '/')))
      .map((p) => p.nombre);
    return {
      nivel,
      nombre: item?.nombre ?? this.nombreApp(),
      codigo: item?.codigo ?? '',
      estado: (item?.estado ?? 'activo') as EstadoRecurso,
      apagado:
        (nivel === 'opcion' || nivel === 'accion') && (mod?.estado === 'inactivo' || (nivel === 'accion' && op?.estado === 'inactivo')),
      camino: [this.nombreApp(), mod?.nombre, op?.nombre, ac?.nombre].filter(Boolean).join(' › '),
      hijos,
      resumen,
      perfiles,
    };
  });

  conectar(app: Signal<string>): void {
    this.fuente.set(app);
  }

  hermanosDe(mods: ModuloApp[], ruta: string): { codigo: string; nombre: string }[] {
    const [m, o] = ruta.split('/');
    const n = ruta.split('/').length;
    if (n === 1) return mods;
    const mod = mods.find((x) => x.codigo === m);
    if (n === 2) return mod?.opciones ?? [];
    return mod?.opciones.find((x) => x.codigo === o)?.acciones ?? [];
  }

  moverA(origen: string, destino: string, antes: boolean): void {
    const actual = this.hermanosDe(this.mods(), origen);
    const i = actual.findIndex((x) => x.codigo === origen.split('/').pop());
    const j = actual.findIndex((x) => x.codigo === destino.split('/').pop());
    if (i < 0 || j < 0) return;
    const nueva = reordenar(actual, i, j, antes);
    if (nueva.every((x, k) => x === actual[k])) return;
    const n = origen.split('/').length;
    const nivel: Nivel = n === 1 ? 'modulo' : n === 2 ? 'opcion' : 'accion';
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

  buscar(mods: ModuloApp[], m?: string, o?: string, a?: string): { nombre: string; estado: EstadoRecurso } | undefined {
    const mod = mods.find((x) => x.codigo === m);
    if (!o) return mod;
    const op = mod?.opciones.find((x) => x.codigo === o);
    if (!a) return op;
    return op?.acciones.find((x) => x.codigo === a);
  }
}

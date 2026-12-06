import { computed, inject, Injectable, signal, Signal } from '@angular/core';
import { SeguridadStore } from '@core/estado/seguridad.store';
import { ACCIONES_BASE } from '../../data/estructuras.semilla';
import { BorradorPerfil } from '../../models/borradores-aplicativo.model';
import { ConsultaAplicativosService } from '../../services/consulta-aplicativos.service';
import { EdicionAplicativoService } from '../../services/edicion-aplicativo.service';
import { EstructurasService } from '../../services/estructuras.service';
import { PerfilesService } from '../../services/perfiles.service';
import { rutasDe } from '../../utils/estructura.util';

@Injectable()
export class PerfilEditorStore {
  private readonly perfilesService = inject(PerfilesService);
  private readonly estructurasService = inject(EstructurasService);
  private readonly seguridadStore = inject(SeguridadStore);
  private readonly edicionAplicativoService = inject(EdicionAplicativoService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);

  private readonly fuente = signal<Signal<string> | null>(null);
  readonly app = computed(() => this.fuente()?.() ?? '');
  readonly seleccion = signal<string | null>(null);
  readonly pendiente = signal<string | null>(null);
  readonly empezado = signal(false);
  readonly copiadoDe = signal('');
  readonly soloVer = computed(() => this.consultaAplicativosService.deBaja(this.app()));
  readonly perfiles = computed(() => this.perfilesService.catalogo().filter((p) => p.app === this.app()));
  readonly mods = computed(() => this.estructurasService.estructura(this.app()));
  readonly todas = computed(() => rutasDe(this.mods()));
  readonly columnas = computed(() => {
    const usadas = new Set(this.mods().flatMap((m) => m.opciones.flatMap((o) => o.acciones.map((a) => a.codigo))));
    const orden = Object.keys(ACCIONES_BASE);
    return [...usadas].sort((a, b) => (orden.indexOf(a) + 1 || 99) - (orden.indexOf(b) + 1 || 99));
  });
  private readonly original = computed<BorradorPerfil | null>(() => {
    const s = this.seleccion();
    if (s === 'nuevo') return { app: this.app(), nombre: '', descripcion: '', tipos: [], permisos: [] };
    const p = this.perfiles().find((x) => x.id === s);
    return p
      ? { id: p.id, app: p.app, nombre: p.nombre, descripcion: p.descripcion, tipos: [...p.tipos], permisos: [...(p.permisos ?? [])] }
      : null;
  });
  readonly borrador = computed(() => {
    const d = this.edicionAplicativoService.perfil(this.app());
    const o = this.original();
    if (d && o && (d.id ?? 'nuevo') === (o.id ?? 'nuevo')) return d;
    return o;
  });
  readonly sucio = computed(() => {
    const b = this.borrador();
    const o = this.original();
    if (!b || !o) return false;
    if (!b.id) return true;
    const igual = (x: string[], y: string[]) => x.length === y.length && x.every((v) => y.includes(v));
    return b.nombre !== o.nombre || b.descripcion !== o.descripcion || !igual(b.tipos, o.tipos) || !igual(b.permisos, o.permisos);
  });
  readonly duplicado = computed(() => {
    const b = this.borrador();
    const n = b?.nombre.trim().toLowerCase() ?? '';
    return !!n && this.perfiles().some((p) => p.id !== b?.id && p.nombre.toLowerCase() === n);
  });
  readonly errNombre = computed(() => {
    const n = this.borrador()?.nombre.trim() ?? '';
    if (!n) return 'Escribe el nombre del perfil.';
    if (n.length < 3) return 'Mínimo 3 caracteres.';
    if (this.duplicado()) return 'Ya hay un perfil con ese nombre.';
    return '';
  });

  personas(id: string): number {
    return new Set(
      this.seguridadStore
        .valor()
        .asignaciones.filter((a) => a.perfil === id)
        .map((a) => a.sub),
    ).size;
  }

  conectar(app: Signal<string>): void {
    this.fuente.set(app);
  }

  nombreAccion(c: string): string {
    return (
      ACCIONES_BASE[c] ??
      this.mods()
        .flatMap((m) => m.opciones.flatMap((o) => o.acciones))
        .find((a) => a.codigo === c)?.nombre ??
      c
    );
  }

  cambiar(c: Partial<BorradorPerfil>): void {
    const b = this.borrador();
    if (b) this.edicionAplicativoService.fijarPerfil(this.app(), { ...b, ...c });
  }

  alternarRutas(rs: string[]): void {
    const b = this.borrador();
    if (!b) return;
    const todas = rs.every((r) => b.permisos.includes(r));
    this.cambiar({ permisos: todas ? b.permisos.filter((r) => !rs.includes(r)) : [...new Set([...b.permisos, ...rs])] });
  }

  soloConsulta(): void {
    this.cambiar({ permisos: this.todas().filter((r) => r.endsWith('/CON')) });
  }

  pedir(id: string): void {
    if (id === this.seleccion()) return;
    if (this.sucio() && this.edicionAplicativoService.perfil(this.app())) {
      this.pendiente.set(id);
      return;
    }
    this.ir(id);
  }

  ir(id: string): void {
    this.edicionAplicativoService.fijarPerfil(this.app(), null);
    this.pendiente.set(null);
    this.empezado.set(false);
    this.copiadoDe.set('');
    this.seleccion.set(id);
  }
}

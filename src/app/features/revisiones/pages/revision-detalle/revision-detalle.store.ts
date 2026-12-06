import { computed, inject, Injectable, signal, Signal } from '@angular/core';
import { RefsService } from '@core/navegacion/refs.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { DecisionRevision, FilaRevision } from '../../models/revision.model';
import { RevisionesService } from '../../services/revisiones.service';

@Injectable()
export class RevisionDetalleStore {
  private readonly sesionesService = inject(SesionesService);
  private readonly revisionesService = inject(RevisionesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly refsService = inject(RefsService);

  private readonly fuente = signal<Signal<string | undefined> | null>(null);
  private readonly ref = computed(() => this.fuente()?.());
  private readonly yo = computed(() => this.sesionesService.personaActual()?.sub ?? '');
  readonly esOficial = computed(() => this.vigilanteService.contexto().permisos.has('revisiones'));
  readonly rev = computed(() => {
    const id = this.refsService.resolver('revision', this.ref());
    return id ? this.revisionesService.revision(id) : undefined;
  });
  readonly filas = computed<FilaRevision[]>(() =>
    (this.rev()?.items ?? []).map((it) => ({ ...it, estado: this.revisionesService.estadoItem(it) })),
  );
  readonly mios = computed(() => this.filas().filter((f) => f.revisor === this.yo()));
  readonly misPendientes = computed(() => (this.rev()?.estado === 'abierta' ? this.mios().filter((f) => f.estado === 'pendiente') : []));
  readonly texto = signal('');
  readonly marcas = signal<Record<string, DecisionRevision>>({});

  conectar(ref: Signal<string | undefined>): void {
    this.fuente.set(ref);
  }

  nombre(sub: string): string {
    return this.consultaUsuariosService.identidad(sub)?.nombre ?? sub;
  }

  cargo(sub: string): string {
    const i = this.consultaUsuariosService.identidad(sub);
    return i ? `${i.cargo} · ${i.unidad}` : '';
  }

  perfilNombre(id: string): string {
    return this.perfilesService.perfil(id)?.nombre ?? id;
  }

  appDe(id: string): string {
    const p = this.perfilesService.perfil(id);
    return p ? this.consultaAplicativosService.nombreApp(p.app) : '';
  }
}

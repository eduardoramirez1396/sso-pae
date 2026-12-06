import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { DIA, fecha } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { TiposUnidadService } from '@features/unidades/services/tipos-unidad.service';
import { UnidadesService } from '@features/unidades/services/unidades.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { MIGA_REVISIONES } from '../../data/migas.data';
import { MESES_REVISION } from '../../data/revision.data';
import { BorradorRevision } from '../../models/borradores-revision.model';
import { DecisionRevision } from '../../models/revision.model';
import { RevisionesService } from '../../services/revisiones.service';

@Component({
  selector: 'app-revision-nueva',
  imports: [Encabezado, Icono, FormsModule, Selector, Avatar, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './revision-nueva.html',
})
export class RevisionNueva implements OnInit {
  private readonly unidadesService = inject(UnidadesService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly sesionesService = inject(SesionesService);
  private readonly revisionesService = inject(RevisionesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly tiposUnidadService = inject(TiposUnidadService);
  private readonly accionesService = inject(AccionesService);
  private readonly borradoresService = inject(BorradoresService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  private readonly relojService = inject(RelojService);

  protected readonly fecha = fecha;
  private readonly hoy = new Date(this.relojService.ahora());
  protected readonly nombre = signal(`Revisión periódica · ${MESES_REVISION[this.hoy.getMonth()]} ${this.hoy.getFullYear()}`);
  protected readonly unidades = signal<string[]>([]);
  protected readonly apps = signal<string[]>([]);
  protected readonly dias = signal(15);
  protected readonly siNoResponde = signal<DecisionRevision>('mantener');
  protected readonly intento = signal(false);
  protected readonly limite = computed(() => this.relojService.ahora() + this.dias() * DIA);
  protected readonly rapidos = [
    { id: 'todas', t: 'Todas' },
    { id: 'ut', t: 'Todas las UT' },
    { id: 'sede', t: 'Sede central' },
    { id: 'externos', t: 'Comités y empresas' },
  ];
  protected readonly unidadesOpc = computed<OpcionSelector[]>(() =>
    this.unidadesService
      .unidadesActivas()
      .filter((u) => u.tipo !== 'oficina')
      .map((u) => ({
        valor: u.nombre,
        etiqueta: u.nombre,
        detalle: this.tiposUnidadService.nombreTipo(u.tipo),
        grupo: this.tiposUnidadService.nombreTipo(u.tipo),
      })),
  );
  protected readonly appsOpc = computed<OpcionSelector[]>(() =>
    [...new Set(this.perfilesService.catalogo().map((p) => p.app))].map((a) => ({
      valor: a,
      etiqueta: this.consultaAplicativosService.nombreApp(a),
      detalle: a === 'consola' ? 'Perfiles privilegiados' : undefined,
    })),
  );
  private readonly yo = computed(() => this.sesionesService.personaActual()?.sub ?? '');
  protected readonly plan = computed(() => this.revisionesService.planRevision(this.unidades(), this.apps(), this.yo()));
  protected readonly responsables = computed(() => {
    const m = new Map<string, number>();
    for (const it of this.plan()) m.set(it.revisor, (m.get(it.revisor) ?? 0) + 1);
    return [...m]
      .map(([sub, n]) => ({
        sub,
        n,
        nombre: this.consultaUsuariosService.identidad(sub)?.nombre ?? sub,
        papel: this.revisionesService.papelDe(sub),
      }))
      .sort((a, b) => b.n - a.n);
  });
  protected readonly alertas = computed(() => {
    const ahora = this.relojService.ahora();
    const l = this.plan();
    return {
      privilegiados: l.filter((it) => this.perfilesService.perfil(it.perfil)?.privilegiado).length,
      inactivos: l.filter((it) => {
        const u = this.consultaUsuariosService.identidad(it.sub)?.ultimoIngreso;
        return !u || ahora - u > 90 * DIA;
      }).length,
    };
  });
  protected readonly error = computed(() =>
    !this.nombre().trim() ? 'Ponle un nombre a la revisión.' : !this.plan().length ? 'Con estos filtros no hay accesos que revisar.' : '',
  );

  ngOnInit(): void {
    this.interfazService.fijar('Nueva revisión periódica', [MIGA_ADMIN, { t: 'Por aprobar' }, MIGA_REVISIONES, { t: 'Nueva' }]);
  }

  private grupo(id: string): string[] {
    const u = this.unidadesService.unidadesActivas();
    if (id === 'ut') return u.filter((x) => x.tipo === 'ut').map((x) => x.nombre);
    if (id === 'sede') return u.filter((x) => x.tipo === 'sede').map((x) => x.nombre);
    if (id === 'externos') return u.filter((x) => this.tiposUnidadService.esExterna(x)).map((x) => x.nombre);
    return [];
  }

  protected rapidoActivo(id: string): boolean {
    const sel = [...this.unidades()].sort().join('|');
    return sel === [...this.grupo(id)].sort().join('|');
  }

  protected aplicarRapido(id: string): void {
    this.unidades.set(this.grupo(id));
  }

  protected continuar(): void {
    this.intento.set(true);
    if (this.error()) return;
    const b: BorradorRevision = {
      nombre: this.nombre().trim(),
      unidades: this.unidades(),
      apps: this.apps(),
      dias: this.dias(),
      siNoResponde: this.siNoResponde(),
    };
    void this.router.navigateByUrl(this.accionesService.url('iniciar-revision', this.borradoresService.guardar('revision', b)));
  }
}

import { ChangeDetectionStrategy, Component, computed, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { fecha } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { Secciones } from '@features/accesos/components/secciones/secciones';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { RevisionAccesos } from '../../models/revision.model';
import { RevisionesService } from '../../services/revisiones.service';
import { plazoTexto } from '../../utils/revision.util';

@Component({
  selector: 'app-revisiones',
  imports: [Encabezado, Icono, RouterLink, Secciones],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './revisiones-lista.html',
})
export class RevisionesPagina implements OnInit {
  private readonly sesionesService = inject(SesionesService);
  private readonly revisionesService = inject(RevisionesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly refsService = inject(RefsService);
  private readonly interfazService = inject(InterfazService);
  private readonly relojService = inject(RelojService);

  protected readonly fecha = fecha;
  protected readonly pasos = [
    {
      n: 1,
      t: 'El oficial abre la revisión',
      d: 'Elige qué unidades y aplicativos entran y el plazo. El sistema reparte cada acceso a su responsable.',
    },
    {
      n: 2,
      t: 'Cada responsable decide',
      d: 'Mantener o quitar, con sugerencias (por ejemplo, quien no ingresa hace 90 días). Nadie revisa sus propios accesos.',
    },
    {
      n: 3,
      t: 'Se cierra y queda la evidencia',
      d: 'Lo que nadie revisó se mantiene o se quita, según se eligió. El resultado se descarga para auditoría.',
    },
  ];
  private readonly yo = computed(() => this.sesionesService.personaActual()?.sub ?? '');
  protected readonly puedeCrear = computed(() => this.vigilanteService.contexto().permisos.has('revisiones'));
  protected readonly mias = computed(() => this.revisionesService.porRevisarDe(this.yo()));
  protected readonly lista = computed(() =>
    this.puedeCrear()
      ? this.revisionesService.revisiones()
      : this.revisionesService.revisiones().filter((r) => r.items.some((it) => it.revisor === this.yo())),
  );

  ngOnInit(): void {
    this.interfazService.fijar('Por aprobar · Revisión periódica', [MIGA_ADMIN, { t: 'Por aprobar' }, { t: 'Revisión periódica' }]);
  }

  protected ref(id: string): string {
    return this.refsService.de('revision', id);
  }

  protected plazo(r: RevisionAccesos) {
    return plazoTexto(r, this.relojService.ahora());
  }

  protected appsTexto(apps: string[]): string {
    return apps.length ? apps.map((a) => this.consultaAplicativosService.nombreApp(a)).join(', ') : 'Todos';
  }

  protected cuentas(r: RevisionAccesos) {
    const soloMios = !this.puedeCrear();
    const items = soloMios ? r.items.filter((it) => it.revisor === this.yo()) : r.items;
    const est = items.map((it) => this.revisionesService.estadoItem(it));
    const total = est.length;
    const pendientes = est.filter((e) => e === 'pendiente').length;
    const mantener = est.filter((e) => e === 'mantener').length;
    const quitar = est.filter((e) => e === 'quitar').length;
    const hechos = total - pendientes;
    return { total, hechos, pendientes, mantener, quitar, pct: total ? Math.round((hechos / total) * 100) : 100, soloMios };
  }
}

import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ExportadorService } from '@core/exportar/exportador.service';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { OrigenesService } from '@core/navegacion/origenes.service';
import { fecha, hace } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Cifra } from '@shared/ui/cifra/cifra';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { MIGA_REVISIONES } from '../../data/migas.data';
import { FilaRevision, VistaRevision } from '../../models/revision.model';
import { MarcasRevisionService } from '../../services/marcas-revision.service';
import { RevisionesService } from '../../services/revisiones.service';
import { plazoTexto } from '../../utils/revision.util';
import { MisDecisiones } from './mis-decisiones/mis-decisiones';
import { RevisionDetalleStore } from './revision-detalle.store';

@Component({
  selector: 'app-revision-detalle',
  imports: [Avatar, Cifra, Encabezado, Icono, MisDecisiones, RouterLink, Tabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './revision-detalle.html',
  providers: [RevisionDetalleStore],
})
export class RevisionDetalle implements OnInit {
  private readonly revisionesService = inject(RevisionesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly accionesService = inject(AccionesService);
  private readonly interfazService = inject(InterfazService);
  private readonly relojService = inject(RelojService);
  private readonly exportadorService = inject(ExportadorService);
  private readonly origenesService = inject(OrigenesService);
  private readonly marcasRevisionService = inject(MarcasRevisionService);
  protected readonly revision = inject(RevisionDetalleStore);

  readonly ref = input<string>();
  readonly vistaQ = input<string>(undefined, { alias: 'vista' });

  protected readonly fecha = fecha;
  protected readonly url = computed(() => `/admin/revisiones/${this.ref() ?? ''}`);
  protected readonly urlCerrar = computed(() =>
    this.revision.rev() ? this.accionesService.url('cerrar-revision', this.revision.rev()!.id) : '/admin/revisiones',
  );
  protected readonly plazo = computed(() =>
    this.revision.rev() ? plazoTexto(this.revision.rev()!, this.relojService.ahora()) : { t: '', tono: 'neutra' as const },
  );
  private readonly alcance = computed(() => (this.revision.esOficial() ? this.revision.filas() : this.revision.mios()));
  protected readonly vista = linkedSignal<VistaRevision>(() => {
    const q = this.vistaQ() as VistaRevision | undefined;
    const validas = this.pestanas().map((p) => p.id);
    if (q && validas.includes(q)) return q;
    return this.revision.misPendientes().length ? 'mias' : this.revision.esOficial() ? 'responsables' : 'hechos';
  });
  protected readonly cuentas = computed(() => {
    const l = this.alcance();
    const pendientes = l.filter((f) => f.estado === 'pendiente').length;
    const hechos = l.length - pendientes;
    return {
      total: l.length,
      pendientes,
      hechos,
      mantener: l.filter((f) => f.estado === 'mantener').length,
      quitar: l.filter((f) => f.estado === 'quitar').length,
      pct: l.length ? Math.round((hechos / l.length) * 100) : 100,
    };
  });
  protected readonly pestanas = computed(() => {
    const l: { id: VistaRevision; t: string; icono: string; n: number }[] = [];
    if (this.revision.mios().length && this.revision.rev()?.estado === 'abierta')
      l.push({ id: 'mias', t: 'Por revisar', icono: 'escudo-check', n: this.revision.misPendientes().length });
    l.push({ id: 'hechos', t: 'Revisados', icono: 'check', n: this.alcance().filter((f) => f.estado !== 'pendiente').length });
    if (this.revision.esOficial()) {
      l.push({ id: 'todos', t: 'Todos los accesos', icono: 'lista', n: this.revision.filas().length });
      l.push({ id: 'responsables', t: 'Por responsable', icono: 'usuarios', n: this.responsables().length });
    }
    return l;
  });
  protected readonly responsables = computed(() => {
    const m = new Map<string, FilaRevision[]>();
    for (const f of this.revision.filas()) m.set(f.revisor, [...(m.get(f.revisor) ?? []), f]);
    return [...m]
      .map(([sub, l]) => {
        const pendientes = l.filter((f) => f.estado === 'pendiente').length;
        return {
          sub,
          nombre: this.revision.nombre(sub),
          papel: this.revisionesService.papelDe(sub),
          total: l.length,
          pendientes,
          hechos: l.length - pendientes,
          mantener: l.filter((f) => f.estado === 'mantener').length,
          quitar: l.filter((f) => f.estado === 'quitar').length,
        };
      })
      .sort((a, b) => b.pendientes - a.pendientes || b.total - a.total);
  });
  protected readonly idFila = (f: FilaRevision) => f.aid;
  protected readonly columnas = computed<Columna<FilaRevision>[]>(() => [
    { id: 'persona', titulo: 'Persona', valor: (f) => this.revision.nombre(f.sub), sub: (f) => this.revision.cargo(f.sub), movil: true },
    {
      id: 'perfil',
      titulo: 'Acceso',
      valor: (f) => this.revision.perfilNombre(f.perfil),
      sub: (f) => `${this.revision.appDe(f.perfil)} · ${f.ambito}`,
      movil: true,
    },
    {
      id: 'decision',
      titulo: 'Decisión',
      valor: (f) => this.decisionTexto(f),
      tono: (f) => (f.estado === 'mantener' ? 'ok' : f.estado === 'quitar' ? 'peligro' : f.estado === 'pendiente' ? 'aviso' : 'neutra'),
      movil: true,
    },
    {
      id: 'quien',
      titulo: 'Decidió',
      valor: (f) => f.decididoPor ?? '—',
      sub: (f) => (f.decidido ? hace(f.decidido, this.relojService.ahora()) : ''),
      orden: (f) => f.decidido ?? 0,
    },
    ...(this.revision.esOficial()
      ? [
          {
            id: 'revisor',
            titulo: 'Responsable',
            valor: (f: FilaRevision) => this.revision.nombre(f.revisor),
            sub: (f: FilaRevision) => this.revisionesService.papelDe(f.revisor),
          },
        ]
      : []),
  ]);
  protected readonly filasTabla = computed(() =>
    this.vista() === 'hechos' ? this.alcance().filter((f) => f.estado !== 'pendiente') : this.alcance(),
  );

  constructor() {
    this.revision.conectar(this.ref);
  }

  ngOnInit(): void {
    const r = this.revision.rev();
    this.interfazService.fijar(r ? `${r.id} · ${r.nombre}` : 'Revisión', [
      MIGA_ADMIN,
      { t: 'Por aprobar' },
      MIGA_REVISIONES,
      { t: r?.id ?? 'Revisión' },
    ]);
    if (r) {
      const pend = new Set(this.revision.misPendientes().map((f) => f.aid));
      const guardadas = Object.entries(this.marcasRevisionService.de(r.id)).filter(([aid]) => pend.has(aid));
      this.revision.marcas.set(Object.fromEntries(guardadas));
    }
  }

  private decisionTexto(f: FilaRevision): string {
    if (f.estado === 'pendiente') return 'Por revisar';
    if (f.estado === 'ya_no_existe') return 'Ya no tenía el acceso';
    if (f.sinRespuesta) return f.estado === 'quitar' ? 'Quitado (nadie respondió)' : 'No revisado (se mantuvo)';
    return f.estado === 'quitar' ? 'Quitar' : 'Mantener';
  }

  protected recordar(): void {
    const n = this.revisionesService.recordarRevision(this.revision.rev()!.id);
    this.interfazService.avisar(
      n ? `Se envió un recordatorio a ${n} ${n === 1 ? 'responsable' : 'responsables'}.` : 'Nadie tiene pendientes.',
      n ? 'ok' : 'info',
    );
  }

  protected descargar(): void {
    const r = this.revision.rev()!;
    const filas = this.revision.filas().map((f) => {
      const i = this.consultaUsuariosService.identidad(f.sub);
      return [
        i?.nombre ?? f.sub,
        i?.usuario ?? '',
        i?.unidad ?? '',
        this.revision.perfilNombre(f.perfil),
        this.revision.appDe(f.perfil),
        f.ambito,
        this.revision.nombre(f.revisor),
        this.revisionesService.papelDe(f.revisor),
        this.decisionTexto(f),
        f.decididoPor ?? '',
        f.decidido ? new Date(f.decidido).toISOString().slice(0, 16).replace('T', ' ') : '',
      ];
    });
    this.exportadorService.csv(
      `Revisión de accesos ${r.id}`,
      [
        'Persona',
        'Usuario',
        'Unidad',
        'Perfil',
        'Aplicativo',
        'Ámbito',
        'Responsable',
        'Papel del responsable',
        'Decisión',
        'Decidió',
        'Fecha',
      ],
      filas,
      { detalle: `Descargó el resultado de la revisión ${r.id} (${filas.length} accesos).` },
    );
  }

  protected verPersona(sub: string): void {
    this.origenesService.verPersona(sub);
  }
}

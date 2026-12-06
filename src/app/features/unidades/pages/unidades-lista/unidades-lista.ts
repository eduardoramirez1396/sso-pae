import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { Cifra } from '@shared/ui/cifra/cifra';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { CORTO } from '../../data/formulario-unidad.data';
import { FiltroUnidades } from '../../models/filtro-unidades.model';
import { Unidad } from '../../models/unidad.model';
import { TiposUnidadService } from '../../services/tipos-unidad.service';
import { UnidadesService } from '../../services/unidades.service';

@Component({
  selector: 'app-unidades',
  imports: [Encabezado, Cifra, Tabla, Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado
      titulo="Unidades"
      sub="Paso 1 de la puesta en marcha. Aquí se crea la estructura del PAE. Toda lista de unidades del sistema sale de aquí: la unidad de cada persona, los ámbitos de los accesos y los grupos.">
      <a routerLink="/admin/unidades/tipos" class="btn"><app-icono n="capas" [tam]="16" /> Tipos de unidad</a>
      <a routerLink="/admin/unidades/nueva" class="btn-primario"><app-icono n="mas" [tam]="16" /> Nueva unidad</a>
    </app-encabezado>

    <div class="escalonar mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <app-cifra
        etiqueta="Unidades activas"
        [valor]="cifras().activas"
        icono="edificio"
        url="/admin/unidades"
        [q]="{ ver: 'todas' }"
        [nota]="cifras().inactivas + ' inactivas'" />
      <app-cifra
        etiqueta="Unidades territoriales"
        [valor]="cifras().ut"
        icono="ubicacion"
        tono="info"
        url="/admin/unidades"
        [q]="{ ver: 'ut' }"
        [nota]="cifras().cgc + ' comités de compra'" />
      <app-cifra
        etiqueta="Con responsable de accesos"
        [valor]="cifras().con"
        icono="usuario-check"
        tono="ok"
        url="/admin/organizadores"
        nota="Administran a su propia gente" />
      <app-cifra
        etiqueta="Sin responsable de accesos"
        [valor]="cifras().sin"
        icono="alerta"
        tono="aviso"
        url="/admin/organizadores"
        nota="Unidades con personas" />
    </div>

    <div class="mt-5">
      <app-tabla
        [filas]="filas()"
        [columnas]="columnas"
        [idFila]="idFila"
        [acciones]="acciones"
        buscador="Buscar por nombre, código o ubicación"
        ordenInicial="unidad"
        vacio="No hay unidades con este filtro."
        (accion)="alAccion($event)"
        (abrir)="editar($event)">
        <div filtros class="flex flex-wrap gap-1.5">
          @for (f of filtros(); track f.id) {
            <button type="button" class="chip-filtro" [class.activo]="filtro() === f.id" (click)="filtro.set(f.id)">
              {{ f.t }} <span class="num text-tenue">{{ cuenta(f.id) }}</span>
            </button>
          }
        </div>
      </app-tabla>
    </div>
  `,
})
export class UnidadesPagina implements OnInit {
  private readonly tiposUnidadService = inject(TiposUnidadService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly accionesService = inject(AccionesService);
  private readonly refsService = inject(RefsService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);

  readonly ver = input<string>();

  protected readonly filtro = linkedSignal<FiltroUnidades>(() => (this.ver() as FiltroUnidades) || 'todas');
  protected readonly filtros = computed<{ id: FiltroUnidades; t: string }[]>(() => [
    { id: 'todas', t: 'Todas' },
    ...this.tiposUnidadService
      .tiposUnidad()
      .filter((t) => !t.propio || this.unidadesService.unidades().some((u) => u.tipo === t.id))
      .map((t) => ({ id: t.id as FiltroUnidades, t: CORTO[t.id] ?? t.nombre })),
    { id: 'inactivas', t: 'Inactivas' },
  ]);
  private readonly usos = computed(
    () => new Map(this.unidadesService.unidades().map((u) => [u.nombre, this.unidadesService.usoDe(u.nombre)])),
  );
  protected readonly cifras = computed(() => {
    const act = this.unidadesService.unidadesActivas();
    const conGente = act.filter((u) => !this.tiposUnidadService.esExterna(u) && (this.usos().get(u.nombre)?.personas ?? 0) > 0);
    const con = conGente.filter((u) => (this.usos().get(u.nombre)?.organizadores.length ?? 0) > 0).length;
    return {
      activas: act.length,
      inactivas: this.unidadesService.unidades().length - act.length,
      ut: act.filter((u) => u.tipo === 'ut').length,
      cgc: act.filter((u) => u.tipo === 'cgc').length,
      con,
      sin: conGente.length - con,
    };
  });
  protected readonly filas = computed(() => this.unidadesService.unidades().filter((u) => this.coincide(u, this.filtro())));
  protected readonly idFila = (u: Unidad) => u.id;
  protected readonly columnas: Columna<Unidad>[] = [
    {
      id: 'unidad',
      titulo: 'Unidad',
      valor: (u) => u.nombre.toUpperCase(),
      sub: (u) => `${u.codigo} · ${this.tiposUnidadService.nombreTipo(u.tipo)}`,
      movil: true,
      orden: (u) => this.orden(u),
    },
    { id: 'abrev', titulo: 'Abreviatura', valor: (u) => u.abreviatura ?? '—' },
    { id: 'padre', titulo: 'Depende de', valor: (u) => u.padre?.toUpperCase() ?? 'Ninguna' },
    { id: 'region', titulo: 'Ubicación', valor: (u) => u.region ?? '—', sub: (u) => [u.provincia, u.distrito].filter(Boolean).join(' · ') },
    {
      id: 'personas',
      titulo: 'Personas',
      valor: (u) => String(this.usos().get(u.nombre)?.personas ?? 0),
      orden: (u) => this.usos().get(u.nombre)?.personas ?? 0,
      movil: true,
    },
    {
      id: 'org',
      titulo: 'Responsable de accesos',
      valor: (u) => this.organizador(u),
      tono: (u) =>
        this.tiposUnidadService.esExterna(u) || this.usos().get(u.nombre)?.organizadores.length || !this.usos().get(u.nombre)?.personas
          ? null
          : 'aviso',
    },
    {
      id: 'estado',
      titulo: 'Estado',
      valor: (u) => (u.estado === 'activa' ? 'Activa' : 'Inactiva'),
      tono: (u) => (u.estado === 'activa' ? 'ok' : 'neutra'),
      movil: true,
    },
  ];
  protected readonly acciones = (u: Unidad): ItemMenu[] => [
    { id: 'editar', etiqueta: 'Editar', icono: 'ajustes' },
    {
      id: 'organizador',
      etiqueta: 'Nombrar responsable de accesos',
      icono: 'usuario-mas',
      deshabilitado: u.estado !== 'activa' || this.tiposUnidadService.esExterna(u),
      ayuda: this.tiposUnidadService.esExterna(u)
        ? 'Sus usuarios son de fuera del PAE: los registra el equipo de accesos'
        : u.estado !== 'activa'
          ? 'La unidad está inactiva'
          : undefined,
    },
    { id: 'personas', etiqueta: 'Ver sus personas', icono: 'usuarios' },
    {
      id: 'alternar-unidad',
      etiqueta: u.estado === 'activa' ? 'Desactivar' : 'Volver a activar',
      icono: u.estado === 'activa' ? 'pausa' : 'play',
      tono: u.estado === 'activa' ? 'peligro' : 'normal',
    },
  ];

  ngOnInit(): void {
    this.interfazService.fijar('Unidades', [MIGA_ADMIN, { t: 'Unidades' }]);
  }

  protected cuenta(f: FiltroUnidades): number {
    return this.unidadesService.unidades().filter((u) => this.coincide(u, f)).length;
  }

  private coincide(u: Unidad, f: FiltroUnidades): boolean {
    if (f === 'inactivas') return u.estado === 'inactiva';
    return f === 'todas' || u.tipo === f;
  }

  private orden(u: Unidad): string {
    const p = u.padre ? this.unidadesService.unidad(u.padre) : undefined;
    const n = u.nombre.toUpperCase();
    if (u.tipo === 'sede') return `0 ${n}`;
    if (u.tipo === 'oficina') return `1 ${n}`;
    if (u.tipo === 'ut') return `2 ${n}`;
    if (p) return `2 ${p.nombre.toUpperCase()} ${u.tipo === 'cgc' ? 1 : 2} ${n}`;
    return `3 ${this.tiposUnidadService.nombreTipo(u.tipo).toUpperCase()} ${n}`;
  }

  private organizador(u: Unidad): string {
    if (this.tiposUnidadService.esExterna(u))
      return u.padre ? `Lo administra ${u.padre.toUpperCase()}` : 'Lo administra el equipo de accesos';
    const l = this.usos().get(u.nombre)?.organizadores ?? [];
    return l.length ? l.map((s) => this.consultaUsuariosService.identidad(s)?.nombre ?? s).join(', ') : 'Sin responsable de accesos';
  }

  protected editar(u: Unidad): void {
    void this.router.navigate(['/admin/unidades', this.refsService.de('unidad', u.id)]);
  }

  protected alAccion(e: { id: string; fila: Unidad }): void {
    if (e.id === 'editar') return this.editar(e.fila);
    if (e.id === 'organizador') return void this.router.navigate(['/admin/organizadores'], { queryParams: { unidad: e.fila.nombre } });
    if (e.id === 'personas') return void this.router.navigate(['/admin/identidades'], { queryParams: { unidad: e.fila.nombre } });
    void this.router.navigateByUrl(this.accionesService.url(e.id, e.fila.id));
  }
}

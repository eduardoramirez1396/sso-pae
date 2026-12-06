import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { OrigenesService } from '@core/navegacion/origenes.service';
import { DIA, fecha } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Cifra } from '@shared/ui/cifra/cifra';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { Secciones } from '../../components/secciones/secciones';
import { BorradorRenovacion } from '../../models/borradores-acceso.model';
import { FilaAcceso, VistaAccesos } from '../../models/listado-accesos.model';
import { ConsultaAccesosService } from '../../services/consulta-accesos.service';

@Component({
  selector: 'app-accesos',
  imports: [Encabezado, Cifra, Tabla, Icono, RouterLink, Secciones],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado
      titulo="Accesos"
      [sub]="
        esOrg()
          ? 'Los accesos de ' + unidad() + ': quién puede hacer qué, dónde y hasta cuándo.'
          : 'Quién puede hacer qué, dónde y hasta cuándo. Elige abajo cómo quieres verlo.'
      ">
      <a routerLink="/admin/accesos/dar" class="btn-primario"><app-icono n="llave" [tam]="16" /> Dar acceso</a>
    </app-encabezado>
    <app-secciones seccion="accesos" activa="persona" />

    <div class="escalonar mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
      <app-cifra
        etiqueta="Accesos vigentes"
        [valor]="cifras().vigentes"
        icono="llave"
        url="/admin/accesos"
        [q]="{ vista: 'todos' }"
        [nota]="cifras().personas + ' personas con algún acceso'" />
      <app-cifra
        etiqueta="Por vencer"
        [valor]="cifras().porVencer"
        icono="reloj"
        tono="aviso"
        url="/admin/accesos"
        [q]="{ vista: 'por_vencer' }"
        nota="En los próximos 15 días" />
      <app-cifra
        etiqueta="Vencidos"
        [valor]="cifras().vencidos"
        icono="alerta"
        tono="peligro"
        url="/admin/accesos"
        [q]="{ vista: 'vencidos' }"
        nota="Ya no valen: renueva o quita" />
    </div>

    <div class="pestanas mt-6" role="tablist" aria-label="Vigencia">
      @for (t of pestanas(); track t.id) {
        <button
          type="button"
          role="tab"
          class="pestana"
          [class.activa]="vista() === t.id"
          [attr.aria-selected]="vista() === t.id"
          (click)="vista.set(t.id)">
          <app-icono [n]="t.icono" [tam]="16" />{{ t.t }}<span class="contador">{{ t.n }}</span>
        </button>
      }
    </div>

    <div class="mt-4">
      <app-tabla
        [filas]="filas()"
        [columnas]="columnas"
        [idFila]="idFila"
        [acciones]="acciones"
        buscador="Buscar por persona, cargo, perfil, sistema, ámbito u origen"
        [ordenInicial]="vista() === 'todos' ? 'desde' : 'vence'"
        [descendente]="vista() === 'todos'"
        [vacio]="vacio()"
        (accion)="alAccion($event)"
        (abrir)="verPersona($event.sub)" />
    </div>
  `,
})
export class AccesosPagina implements OnInit {
  private readonly sesionesService = inject(SesionesService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly permisosService = inject(PermisosService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly accionesService = inject(AccionesService);
  private readonly borradoresService = inject(BorradoresService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  private readonly relojService = inject(RelojService);
  private readonly origenesService = inject(OrigenesService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly vistaQ = input<string>(undefined, { alias: 'vista' });

  protected readonly vista = linkedSignal<VistaAccesos>(() =>
    ['todos', 'por_vencer', 'vencidos'].includes(this.vistaQ() ?? '') ? (this.vistaQ() as VistaAccesos) : 'todos',
  );
  protected readonly fecha = fecha;
  protected readonly esOrg = computed(() => this.vigilanteService.contexto().rol === 'organizador');
  protected readonly unidad = computed(() => this.vigilanteService.contexto().unidad ?? '');
  private readonly yo = computed(() => this.sesionesService.personaActual()?.sub ?? '');
  private readonly todos = computed<FilaAcceso[]>(() => {
    const l = this.consultaAccesosService.accesosConEstado();
    if (!this.esOrg()) return l;
    const visibles = new Set(this.permisosService.visiblesPara(this.yo()).map((i) => i.sub));
    return l.filter((a) => visibles.has(a.sub));
  });
  protected readonly cifras = computed(() => {
    const l = this.todos();
    const vig = l.filter((a) => a.vigencia !== 'vencido');
    return {
      vigentes: vig.length,
      personas: new Set(vig.map((a) => a.sub)).size,
      porVencer: l.filter((a) => a.vigencia === 'por_vencer').length,
      vencidos: l.filter((a) => a.vigencia === 'vencido').length,
    };
  });
  protected readonly pestanas = computed(() => {
    const c = this.cifras();
    return [
      { id: 'todos' as const, t: 'Vigentes', icono: 'llave', n: c.vigentes },
      { id: 'por_vencer' as const, t: 'Por vencer', icono: 'reloj', n: c.porVencer },
      { id: 'vencidos' as const, t: 'Vencidos', icono: 'alerta', n: c.vencidos },
    ];
  });
  protected readonly filas = computed(() => {
    const v = this.vista();
    const l = this.todos();
    if (v === 'por_vencer') return l.filter((a) => a.vigencia === 'por_vencer');
    if (v === 'vencidos') return l.filter((a) => a.vigencia === 'vencido');
    return l.filter((a) => a.vigencia !== 'vencido');
  });
  protected readonly vacio = computed(
    () =>
      ({ todos: 'No hay accesos.', por_vencer: 'Ningún acceso vence en los próximos 15 días.', vencidos: 'No hay accesos vencidos.' })[
        this.vista()
      ],
  );
  protected readonly idFila = (a: FilaAcceso) => a.id;
  protected readonly columnas: Columna<FilaAcceso>[] = [
    {
      id: 'persona',
      titulo: 'Persona',
      valor: (a) => this.consultaUsuariosService.identidad(a.sub)?.nombre ?? a.sub,
      sub: (a) => {
        const i = this.consultaUsuariosService.identidad(a.sub);
        return i ? this.tiposUsuarioService.nombre(i.tipo) : '';
      },
      movil: true,
      orden: (a) => this.consultaUsuariosService.identidad(a.sub)?.nombre ?? '',
    },
    {
      id: 'cargo',
      titulo: 'Cargo',
      valor: (a) => this.consultaUsuariosService.identidad(a.sub)?.cargo || 'Sin cargo',
      sub: (a) => this.consultaUsuariosService.identidad(a.sub)?.unidad ?? '',
    },
    { id: 'perfil', titulo: 'Perfil', valor: (a) => this.perfilNombre(a.perfil), movil: true },
    { id: 'sistema', titulo: 'Sistema', valor: (a) => this.appDe(a.perfil) },
    { id: 'ambito', titulo: 'Ámbito', valor: (a) => a.ambito },
    {
      id: 'vence',
      titulo: 'Vigencia',
      valor: (a) => this.venceTexto(a),
      sub: (a) => `Desde ${fecha(a.desde)}`,
      tono: (a) => (a.vigencia === 'vencido' ? 'peligro' : a.vigencia === 'por_vencer' ? 'aviso' : a.hasta ? 'neutra' : null),
      orden: (a) => a.hasta ?? Number.MAX_SAFE_INTEGER,
      movil: true,
    },
    {
      id: 'origen',
      titulo: 'Origen',
      valor: (a) => this.consultaAccesosService.origenDe(a).texto,
      sub: (a) => this.consultaAccesosService.origenDe(a).detalle,
      tono: (a) => (a.reemplazo ? 'info' : null),
    },
  ];
  protected readonly acciones = (a: FilaAcceso): ItemMenu[] => {
    const i = this.consultaUsuariosService.identidad(a.sub);
    const puede = !!i && this.permisosService.puede(this.yo(), 'accesos.asignar', i);
    const ayuda = puede ? undefined : a.sub === this.yo() ? 'Es tu propio acceso: lo cambia otro administrador' : 'Fuera de tu alcance';
    return [
      { id: 'r30', etiqueta: 'Renovar 30 días', icono: 'reloj', deshabilitado: !puede, ayuda },
      { id: 'r90', etiqueta: 'Renovar 90 días', icono: 'reloj', deshabilitado: !puede, ayuda },
      { id: 'r365', etiqueta: 'Renovar 1 año', icono: 'calendario', deshabilitado: !puede, ayuda },
      ...(a.hasta
        ? [
            {
              id: 'r0',
              etiqueta: 'Quitar la fecha de fin',
              icono: 'check',
              deshabilitado: !puede || !!this.perfilesService.perfil(a.perfil)?.privilegiado,
              ayuda: this.perfilesService.perfil(a.perfil)?.privilegiado ? 'Un perfil privilegiado debe tener fecha de fin' : ayuda,
            },
          ]
        : []),
      { id: 'quitar-acceso', etiqueta: 'Quitar acceso', icono: 'prohibido', tono: 'peligro', deshabilitado: !puede, ayuda },
      { id: 'persona', etiqueta: 'Ver persona', icono: 'usuario' },
    ];
  };

  ngOnInit(): void {
    if (this.vistaQ() === 'grupos') void this.router.navigateByUrl('/admin/accesos/automaticos', { replaceUrl: true });
    this.interfazService.fijar('Accesos · Por persona', [MIGA_ADMIN, { t: 'Accesos' }]);
  }

  protected perfilNombre(id: string): string {
    return this.perfilesService.perfil(id)?.nombre ?? id;
  }

  protected appDe(id: string): string {
    const p = this.perfilesService.perfil(id);
    return p ? this.consultaAplicativosService.nombreApp(p.app) : '';
  }

  private venceTexto(a: FilaAcceso): string {
    if (!a.hasta) return 'Indefinida';
    const d = Math.ceil((a.hasta - this.relojService.ahora()) / DIA);
    if (d < 0) return `Venció hace ${-d} ${-d === 1 ? 'día' : 'días'}`;
    if (d <= 15) return `En ${d} ${d === 1 ? 'día' : 'días'}`;
    return fecha(a.hasta);
  }

  protected verPersona(sub: string): void {
    this.origenesService.verPersona(sub);
  }

  protected ir(accion: string, id: string): void {
    void this.router.navigateByUrl(this.origenesService.conVolver(this.accionesService.url(accion, id)));
  }

  protected alAccion(e: { id: string; fila: FilaAcceso }): void {
    if (e.id === 'persona') return this.verPersona(e.fila.sub);
    if (e.id.startsWith('r') && /^r\d+$/.test(e.id)) {
      const dias = Number(e.id.slice(1));
      const base = Math.max(this.relojService.ahora(), e.fila.hasta ?? 0);
      const b: BorradorRenovacion = { aid: e.fila.id, hasta: dias ? base + dias * DIA : undefined };
      return this.ir('renovar-acceso', this.borradoresService.guardar('renovacion', b));
    }
    this.ir(e.id, e.fila.id);
  }
}

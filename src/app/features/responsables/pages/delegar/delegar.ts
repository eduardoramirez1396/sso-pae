import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { OrigenesService } from '@core/navegacion/origenes.service';
import { RefsService } from '@core/navegacion/refs.service';
import { DIA, fecha, isoLocal } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { MIGA_USUARIOS } from '@features/usuarios/data/migas.data';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Avatar } from '@shared/ui/avatar/avatar';
import { CampoFecha } from '@shared/ui/campo-fecha/campo-fecha';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { alternado } from '@shared/utils/alternado.util';
import { NOMBRE_PERMISO_DELEGADO } from '../../data/permisos-delegados.data';
import { BorradorDelegacion } from '../../models/borrador-delegacion.model';
import { PermisosDelegados } from '../../models/delegacion.model';
import { ResponsablesService } from '../../services/responsables.service';
import { ResumenDelegacion } from './resumen-delegacion/resumen-delegacion';

@Component({
  selector: 'app-delegar',
  imports: [Encabezado, FormsModule, RouterLink, Icono, Avatar, CampoFecha, ResumenDelegacion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './delegar.html',
})
export class Delegar implements OnInit {
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly responsablesService = inject(ResponsablesService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly permisosService = inject(PermisosService);
  private readonly sesionesService = inject(SesionesService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly accionesService = inject(AccionesService);
  private readonly refsService = inject(RefsService);
  private readonly borradoresService = inject(BorradoresService);
  private readonly relojService = inject(RelojService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  private readonly origenesService = inject(OrigenesService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly ref = input.required<string>();
  readonly origenQ = input<string | undefined>(undefined, { alias: 'origen' });

  protected readonly origen = computed(() => this.origenesService.de(this.origenQ()));
  protected readonly antes = signal('');
  protected readonly NOMBRES = NOMBRE_PERMISO_DELEGADO;
  protected readonly PERMISOS = Object.keys(NOMBRE_PERMISO_DELEGADO) as (keyof PermisosDelegados)[];
  protected readonly clientes = computed(() => this.consultaAplicativosService.clientes().filter((c) => c.estado === 'activo'));
  protected readonly error = signal('');
  private readonly sub = signal<string | null>(null);
  protected readonly persona = computed(() => (this.sub() ? this.consultaUsuariosService.identidad(this.sub()!) : undefined));
  protected readonly bloqueo = computed(() => {
    const i = this.persona();
    return i ? this.responsablesService.motivoNoOrganizador(i.sub, i.unidad) : null;
  });
  protected readonly b = signal<BorradorDelegacion>({
    sub: '',
    unidad: '',
    tipos: ['personal_pae'],
    permisos: { crear: true, suspender: true, baja: false, cerrarSesiones: true, asignarAccesos: true },
    apps: ['sgi-web'],
    hasta: 0,
  });
  protected readonly tipos = computed(() => this.tiposUsuarioService.tipos().filter((t) => !t.inactivo || this.b().tipos.includes(t.id)));
  protected readonly hasta = signal('');
  protected readonly manana = isoLocal(this.relojService.ahora() + DIA);
  protected readonly PLAZOS = [
    { meses: 3, t: '3 meses' },
    { meses: 6, t: '6 meses' },
    { meses: 12, t: '1 año' },
  ];
  protected readonly privilegiados = computed(() =>
    this.perfilesService
      .catalogo()
      .filter((p) => p.privilegiado)
      .map((p) => p.nombre)
      .join(', '),
  );
  protected readonly accesos = computed(() =>
    this.b().apps.map((app) => {
      const elegidos = this.elegidosDe(app).map((id) => this.perfilesService.perfil(id)?.nombre ?? id);
      const todos = this.perfilesDe(app).map((p) => p.nombre);
      return {
        app,
        nombre: this.consultaAplicativosService.cliente(app)?.nombre ?? app,
        perfiles: elegidos.length ? elegidos.join(', ') : `Todos (${todos.join(', ')})`,
      };
    }),
  );

  ngOnInit(): void {
    const sub = this.refsService.resolver('identidad', this.ref());
    const i = sub ? this.consultaUsuariosService.identidad(sub) : undefined;
    if (!i) return this.refsService.rechazar(this.ref(), this.vigilanteService.actor());
    if (!this.permisosService.puede(this.sesionesService.personaActual()!.sub, 'delegaciones', i)) {
      this.permisosService.denegar(this.vigilanteService.actor()!, 'nombrar responsable de accesos', i);
      void this.router.navigate(['/acceso-denegado'], { queryParams: { motivo: 'permiso' } });
      return;
    }
    this.sub.set(sub);
    const d = this.responsablesService.delegacionDe(sub!);
    this.b.update((b) =>
      d
        ? {
            sub: sub!,
            unidad: i.unidad,
            tipos: [...d.tipos],
            permisos: { ...d.permisos },
            apps: [...d.apps],
            perfiles: [...(d.perfiles ?? [])],
            hasta: d.hasta,
          }
        : { ...b, sub: sub!, unidad: i.unidad, hasta: this.finEnMeses(6) },
    );
    if (d && d.unidad !== i.unidad) this.antes.set(d.unidad);
    this.hasta.set(isoLocal(this.b().hasta));
    const o = this.origen();
    this.interfazService.fijar(
      'Nombrar responsable de accesos',
      o
        ? [MIGA_ADMIN, ...o.migas, { t: i.nombre }]
        : [MIGA_ADMIN, MIGA_USUARIOS, { t: i.nombre, url: `/admin/identidades/${this.ref()}` }, { t: 'Responsable de accesos' }],
    );
  }

  protected consulta(url?: string): Record<string, string> | null {
    const q = url?.split('?')[1];
    return q ? Object.fromEntries(new URLSearchParams(q)) : null;
  }

  protected plazoSel(): number | null {
    return this.PLAZOS.find((m) => this.hasta() === isoLocal(this.finEnMeses(m.meses)))?.meses ?? null;
  }

  private finEnMeses(meses: number): number {
    const d = new Date(this.relojService.ahora());
    d.setMonth(d.getMonth() + meses);
    return d.getTime();
  }

  protected elegirPlazo(meses: number): void {
    this.hasta.set(isoLocal(this.finEnMeses(meses)));
  }

  protected fijarPermiso(permiso: keyof PermisosDelegados, valor: boolean): void {
    this.b.update((b) => ({ ...b, permisos: { ...b.permisos, [permiso]: valor } }));
  }

  protected alternarTipo(t: TipoUsuarioId): void {
    this.b.update((b) => ({ ...b, tipos: alternado(b.tipos, t) }));
  }

  protected alternarApp(a: string): void {
    this.b.update((b) => ({ ...b, apps: alternado(b.apps, a) }));
    if (!this.b().apps.includes(a)) this.todosDe(a);
  }

  protected perfilesDe(app: string) {
    return this.perfilesService.catalogo().filter((p) => p.app === app && !p.privilegiado);
  }

  protected hastaTexto(): string {
    const t = new Date(`${this.hasta()}T23:59:00`).getTime();
    return t ? fecha(t) : '…';
  }

  protected elegidosDe(app: string): string[] {
    return (this.b().perfiles ?? []).filter((id) => this.perfilesService.perfil(id)?.app === app);
  }

  protected todosDe(app: string): void {
    this.b.update((b) => ({ ...b, perfiles: (b.perfiles ?? []).filter((id) => this.perfilesService.perfil(id)?.app !== app) }));
  }

  protected alternarPerfil(id: string): void {
    this.b.update((b) => ({ ...b, perfiles: alternado(b.perfiles ?? [], id) }));
  }

  protected continuar(): void {
    this.error.set('');
    const hasta = new Date(`${this.hasta()}T23:59:00`).getTime();
    if (!this.b().apps.length && this.b().permisos.asignarAccesos)
      return this.error.set('Elige al menos un aplicativo cuyos perfiles pueda dar.');
    if (!this.b().unidad) return this.error.set('Esta persona no tiene unidad. Asígnale una en su ficha.');
    const motivo = this.responsablesService.motivoNoOrganizador(this.b().sub, this.b().unidad);
    if (motivo) return this.error.set(motivo);
    if (!Object.values(this.b().permisos).some(Boolean)) return this.error.set('Marca al menos una cosa que podrá hacer.');
    if (!this.b().tipos.length) return this.error.set('Elige al menos un tipo de usuario.');
    if (!hasta || hasta <= this.relojService.ahora()) return this.error.set('La fecha de fin debe ser futura.');
    const id = this.borradoresService.guardar('delegacion', {
      ...this.b(),
      hasta,
      ...(this.origen() ? { volver: this.origen()!.url } : {}),
    });
    void this.router.navigateByUrl(this.accionesService.url('delegar', id));
  }
}

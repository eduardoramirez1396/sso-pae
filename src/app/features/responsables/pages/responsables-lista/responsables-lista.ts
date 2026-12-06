import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { OrigenesService } from '@core/navegacion/origenes.service';
import { RefsService } from '@core/navegacion/refs.service';
import { DIA, fecha } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { TiposUnidadService } from '@features/unidades/services/tipos-unidad.service';
import { UnidadesService } from '@features/unidades/services/unidades.service';
import { opcionesDe } from '@features/unidades/utils/opciones-unidad.util';
import { MIGA_USUARIOS } from '@features/usuarios/data/migas.data';
import { Identidad } from '@features/usuarios/models/identidad.model';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { cuentaNoActiva } from '@features/usuarios/utils/estado-cuenta.util';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { NOMBRE_PERMISO_DELEGADO } from '../../data/permisos-delegados.data';
import { PermisosDelegados } from '../../models/delegacion.model';
import { ResponsablesService } from '../../services/responsables.service';

@Component({
  selector: 'app-organizadores',
  imports: [Encabezado, RouterLink, Icono, Avatar, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './responsables-lista.html',
})
export class Organizadores implements OnInit {
  protected readonly origenesService = inject(OrigenesService);
  private readonly sesionesService = inject(SesionesService);
  private readonly responsablesService = inject(ResponsablesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly permisosService = inject(PermisosService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly tiposUnidadService = inject(TiposUnidadService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly accionesService = inject(AccionesService);
  private readonly refsService = inject(RefsService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  private readonly relojService = inject(RelojService);
  private readonly borradoresService = inject(BorradoresService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly unidadQ = input<string>(undefined, { alias: 'unidad' });
  readonly nuevoQ = input<string>(undefined, { alias: 'nuevo' });

  protected readonly DIA = DIA;
  protected readonly COMO = [
    { n: 1, t: 'Eliges a la persona', d: 'Alguien que trabaja en la unidad. Se encarga solo de la gente de ahí.' },
    {
      n: 2,
      t: 'Le marcas los límites',
      d: 'Qué puede hacer y qué accesos puede dar: qué sistemas y qué perfiles. Nunca perfiles de seguridad.',
    },
    {
      n: 3,
      t: 'Ella atiende a su gente',
      d: 'Registra a sus compañeros y les da accesos. Todo queda en la bitácora y puedes cambiarlo o quitarlo.',
    },
  ];
  protected readonly persona = signal('');
  protected readonly oficina = linkedSignal(() => this.unidadQ() ?? '');
  protected readonly intento = signal(false);
  protected readonly ahora = this.relojService.ahoraSig;
  private readonly actor = computed(() => this.sesionesService.personaActual()?.sub ?? '');
  protected readonly vigentes = computed(() =>
    this.responsablesService.delegaciones().filter((d) => d.estado === 'vigente' && d.hasta > this.ahora()),
  );
  private readonly deLaUnidad = computed(() =>
    this.consultaUsuariosService
      .identidades()
      .filter((i) => i.tipo === 'personal_pae' && i.estado !== 'baja' && !!this.oficina() && i.unidad === this.oficina()),
  );
  protected readonly opcionesPersona = computed<OpcionSelector[]>(() => {
    const ya = new Set(this.vigentes().map((d) => d.sub));
    const l = this.deLaUnidad()
      .map((i) => ({ i, no: this.porQueNo(i, ya) }))
      .sort((a, b) => Number(!!a.no) - Number(!!b.no) || a.i.nombre.localeCompare(b.i.nombre));
    const hay = l.some((x) => !x.no);
    return l.map(({ i, no }) => ({
      valor: i.sub,
      etiqueta: i.nombre,
      detalle: [i.cargo, i.usuario].filter(Boolean).join(' · '),
      ...(no ? { bloqueo: no.no, grupo: hay ? 'No pueden serlo' : undefined, ...(no.enlace ? { enlace: no.enlace } : {}) } : {}),
    }));
  });
  protected readonly candidatos = computed(() => this.opcionesPersona().filter((o) => !o.bloqueo));
  protected readonly listo = computed(() => !!this.oficina() && this.candidatos().some((o) => o.valor === this.persona()));
  protected readonly sinCandidatos = computed(() => {
    const l = this.opcionesPersona();
    const u = this.oficina();
    if (!l.length) return `Aún no hay personal del PAE registrado en ${u}.`;
    if (l.length === 1) return `${l[0].etiqueta} es la única persona de ${u} y no puede serlo. ${l[0].bloqueo}`;
    return `Ninguna de las ${l.length} personas de ${u} puede serlo. En la lista ves por qué.`;
  });
  protected readonly oficinas = computed<OpcionSelector[]>(() =>
    opcionesDe(
      this.unidadesService
        .unidadesActivas()
        .filter((u) => !this.tiposUnidadService.esExterna(u))
        .map((u) => u.nombre),
    ).map((o) => {
      const org = this.unidadesService.usoDe(o.valor).organizadores.map((s) => this.consultaUsuariosService.identidad(s)?.nombre ?? s);
      return { ...o, detalle: org.length ? `Ya la administra ${org.join(', ')}` : 'Sin responsable de accesos' };
    }),
  );
  protected readonly fecha = fecha;

  ngOnInit(): void {
    this.interfazService.fijar('Responsables de accesos', [MIGA_ADMIN, MIGA_USUARIOS, { t: 'Responsables de accesos' }]);
    this.elegirOficina(this.oficina());
    const nuevo = this.refsService.resolver('identidad', this.nuevoQ());
    if (nuevo && this.candidatos().some((o) => o.valor === nuevo)) this.persona.set(nuevo);
  }

  private porQueNo(i: Identidad, ya: Set<string>): { no: string; enlace?: { t: string; url: string } } | null {
    const u = this.oficina();
    const vuelta = `/admin/organizadores?unidad=${encodeURIComponent(u)}&nuevo=${this.origenesService.ref(i.sub)}`;
    const c = cuentaNoActiva(i);
    if (c) return { no: c, enlace: this.origenesService.enlaceCuenta(i, vuelta) };
    if (ya.has(i.sub)) {
      const aqui = `/admin/organizadores?unidad=${encodeURIComponent(u)}`;
      return {
        no: 'Ya es responsable de accesos de esta unidad.',
        enlace: {
          t: 'Cambiar sus límites',
          url: `${this.origenesService.ficha(i.sub)}/delegar?unidad=${encodeURIComponent(u)}&origen=${encodeURIComponent(aqui)}`,
        },
      };
    }
    if (this.consultaAccesosService.esPrivilegiada(i.sub)) {
      const altos = [
        ...new Set(
          this.consultaAccesosService
            .asignacionesDe(i.sub)
            .map((a) => this.perfilesService.perfil(a.perfil))
            .filter((p) => p?.privilegiado)
            .map((p) => p!.nombre),
        ),
      ];
      return {
        no: `Tiene permisos altos (${altos.join(' y ')}): ya administra todo. Para nombrarla, primero hay que quitarle ${altos.length > 1 ? 'esos perfiles' : 'ese perfil'}.`,
        enlace: this.origenesService.resolverEnFicha(i.sub, `Ir a su ficha para ${altos.length > 1 ? 'quitarlos' : 'quitarlo'}`, vuelta),
      };
    }
    const d = this.responsablesService.delegacionDe(i.sub);
    if (d && d.unidad !== u)
      return {
        no: `Ya es responsable de accesos de ${d.unidad}.`,
        enlace: this.origenesService.resolverEnFicha(i.sub, 'Ir a su ficha para revocar esa', vuelta),
      };
    const m = this.responsablesService.motivoNoOrganizador(i.sub, u);
    if (m) return { no: m };
    if (!this.permisosService.puede(this.actor(), 'delegaciones', i)) return { no: 'No tienes permiso para nombrarla.' };
    return null;
  }

  protected consultaDe(url: string): Record<string, string> | null {
    const q = url.split('?')[1];
    return q ? Object.fromEntries(new URLSearchParams(q)) : null;
  }

  protected registrar(nombre: string): void {
    const u = this.oficina();
    if (!u) return;
    const id = this.borradoresService.guardar('identidad-previa', {
      nombre,
      unidad: u,
      volver: `/admin/organizadores?unidad=${encodeURIComponent(u)}`,
    });
    void this.router.navigate(['/admin/identidades/nueva'], { queryParams: { desde: id } });
  }

  protected elegirOficina(u: string): void {
    this.oficina.set(u);
    const l = this.candidatos();
    if (!l.some((o) => o.valor === this.persona())) this.persona.set(l.length === 1 ? l[0].valor : '');
  }

  protected nombrar(e: Event): void {
    e.preventDefault();
    this.intento.set(true);
    if (!this.listo()) return;
    const motivo = this.responsablesService.motivoNoOrganizador(this.persona(), this.oficina());
    if (motivo) return this.interfazService.avisar(motivo, 'aviso');
    void this.router.navigate(['/admin/identidades', this.refsService.de('identidad', this.persona()), 'delegar'], {
      queryParams: { unidad: this.oficina(), origen: this.origenesService.aqui() },
    });
  }

  protected revocar(id: string): void {
    void this.router.navigateByUrl(this.origenesService.conVolver(this.accionesService.url('revocar-delegacion', id)));
  }

  protected refDe(sub: string): string {
    return this.refsService.de('identidad', sub);
  }

  protected nombre(sub: string): string {
    return this.consultaUsuariosService.identidad(sub)?.nombre ?? sub;
  }

  protected cargo(sub: string): string {
    const i = this.consultaUsuariosService.identidad(sub);
    return i ? `${i.cargo} · ${i.unidad}` : '';
  }

  protected permisosDe(d: { permisos: PermisosDelegados }): string[] {
    return (Object.keys(d.permisos) as (keyof PermisosDelegados)[]).filter((k) => d.permisos[k]).map((k) => NOMBRE_PERMISO_DELEGADO[k]);
  }

  protected tiposDe(t: TipoUsuarioId[]): string {
    return this.tiposUsuarioService.nombres(t);
  }

  protected appsDe(a: string[], perfiles: string[] = []): string {
    const txt = (app: string) => {
      const l = perfiles
        .map((id) => this.perfilesService.perfil(id))
        .filter((p) => p?.app === app)
        .map((p) => p!.nombre);
      return l.length ? l.join(', ') : 'todos sus perfiles';
    };
    return a.map((x) => `${this.consultaAplicativosService.cliente(x)?.nombre ?? x} (${txt(x)})`).join(' · ') || '—';
  }
}

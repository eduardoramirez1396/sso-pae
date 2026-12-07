import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { volverSeguro } from '@core/navegacion/volver.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { UnidadesService } from '@features/unidades/services/unidades.service';
import { opcionesDe } from '@features/unidades/utils/opciones-unidad.util';
import { Ayuda } from '@shared/ui/ayuda/ayuda';
import { AYUDA } from '@shared/ui/ayuda/textos-ayuda.data';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { DatosPersonaCampos } from '../../components/datos-persona/datos-persona';
import { FotoPerfil } from '../../components/foto-perfil/foto-perfil';
import { MIGA_USUARIOS } from '../../data/migas.data';
import { BorradorPersona } from '../../models/borradores-usuario.model';
import { CuentaPersona } from '../../models/cuenta-persona.model';
import { DatosPersona } from '../../models/persona.model';
import { TipoUsuarioId } from '../../models/tipo-usuario.model';
import { CicloVidaService } from '../../services/ciclo-vida.service';
import { ConsultaUsuariosService } from '../../services/consulta-usuarios.service';
import { TiposUsuarioService } from '../../services/tipos-usuario.service';
import { cambiosCuenta, cambiosPersona } from '../../utils/cambios-persona.util';
import { errorCorreoPersonal, FORMA_CORREO } from '../../utils/contacto.util';
import { datosDe, limpiarPersona, personaVacia, problemaPersona } from '../../utils/persona.util';

@Component({
  selector: 'app-identidad-editar',
  imports: [Encabezado, FormsModule, RouterLink, Icono, Selector, DatosPersonaCampos, Ayuda, FotoPerfil],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './usuario-editar.html',
})
export class IdentidadEditar implements OnInit {
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly cicloVidaService = inject(CicloVidaService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly permisosService = inject(PermisosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly accionesService = inject(AccionesService);
  private readonly refsService = inject(RefsService);
  private readonly borradoresService = inject(BorradoresService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  private readonly relojService = inject(RelojService);
  private readonly catalogosService = inject(CatalogosService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly ref = input.required<string>();
  readonly b = input<string>();
  readonly volver = input<string>();

  protected readonly volverA = signal<string | undefined>(undefined);
  private readonly sub = signal<string | null>(null);
  protected readonly persona = computed(() => (this.sub() ? this.consultaUsuariosService.identidad(this.sub()!) : undefined));
  protected readonly datos = signal<DatosPersona>(personaVacia());
  protected readonly correo = signal('');
  protected readonly correoVisto = signal(false);
  protected readonly correoPersonal = signal('');
  protected readonly correoPersonalVisto = signal(false);
  protected readonly foto = signal('');
  protected readonly modalidad = signal('');
  protected readonly error = signal('');
  protected readonly puedeCatalogo = computed(() => this.vigilanteService.contexto().permisos.has('catalogos'));
  protected readonly opcionesModalidad = computed<OpcionSelector[]>(() =>
    this.catalogosService.opciones('modalidad', this.persona()?.modalidad),
  );
  private readonly correoLimpio = computed(() => this.correo().trim().toLowerCase());
  protected readonly correoCambia = computed(() => !!this.persona() && this.correoLimpio() !== this.persona()!.correo);
  protected readonly errCorreo = computed(() => {
    const c = this.correoLimpio();
    if (!c) return this.correoVisto() ? 'Escribe el correo.' : '';
    const d = this.consultaUsuariosService.duenoCorreo(c, this.sub() ?? undefined);
    if (d) return `Ese correo ya lo usa ${d.nombre}.`;
    return this.correoVisto() && !FORMA_CORREO.test(c) ? 'Revisa el correo: debe tener la forma nombre@dominio.pe.' : '';
  });
  protected readonly etiquetaCorreo = computed(() =>
    this.tiposUsuarioService.esExterno(this.tipo()) ? 'Correo principal' : 'Correo institucional',
  );
  private readonly correoPersonalLimpio = computed(() => this.correoPersonal().trim().toLowerCase());
  private readonly problemaCorreoPersonal = computed(() =>
    errorCorreoPersonal(
      this.correoPersonalLimpio(),
      this.correoLimpio(),
      this.consultaUsuariosService.duenoCorreo(this.correoPersonalLimpio(), this.sub() ?? undefined),
    ),
  );
  protected readonly errCorreoPersonal = computed(() => {
    const e = this.problemaCorreoPersonal();
    return e.startsWith('Revisa') && !this.correoPersonalVisto() ? '' : e;
  });
  protected readonly cambios = computed(() => {
    const i = this.persona();
    return i
      ? cambiosPersona(i, this.datos(), this.correoLimpio(), this.modalidad() || undefined, {
          correoPersonal: this.correoPersonalLimpio(),
          foto: this.foto(),
        })
      : [];
  });
  protected readonly AYUDA = AYUDA;
  protected readonly nombreTipo = this.tiposUsuarioService.nombre;
  private readonly ctx = this.vigilanteService.contexto;
  protected readonly esOrg = computed(() => this.ctx().rol === 'organizador');
  protected readonly puedeCuenta = computed(() => this.ctx().permisos.has('accesos.asignar'));
  protected readonly tipo = signal<TipoUsuarioId>('personal_pae');
  protected readonly unidad = signal('');
  protected readonly cargo = signal('');
  private readonly cuenta = computed<CuentaPersona>(() => ({ tipo: this.tipo(), unidad: this.unidad(), cargo: this.cargo() }));
  protected readonly opcionesTipo = computed<OpcionSelector[]>(() =>
    this.tiposUsuarioService
      .tipos()
      .filter((t) => t.id === this.persona()?.tipo || (!t.inactivo && (!this.esOrg() || this.ctx().delegacion?.tipos.includes(t.id))))
      .map((t) => ({
        valor: t.id,
        etiqueta: t.nombre,
        grupo: t.externo ? 'Externos' : 'Internos',
      })),
  );
  protected readonly opcionesUnidad = computed(() =>
    this.esOrg()
      ? opcionesDe(this.ctx().unidades!)
      : opcionesDe([...this.unidadesService.unidadesActivas().map((u) => u.nombre), this.persona()?.unidad ?? '']),
  );
  protected readonly opcionesCargo = computed<OpcionSelector[]>(() => {
    const cargos = [
      ...new Set(
        this.consultaUsuariosService
          .identidades()
          .map((i) => i.cargo)
          .filter(Boolean),
      ),
    ].sort();
    return cargos.map((c) => ({ valor: c, etiqueta: c, grupo: 'Cargos registrados' }));
  });
  protected readonly cambiosC = computed(() => {
    const i = this.persona();
    return i && this.puedeCuenta() ? cambiosCuenta(i, this.cuenta(), this.tiposUsuarioService.nombre) : [];
  });
  protected readonly efecto = computed(() =>
    this.cicloVidaService.efectoCambioCuenta(this.sub() ?? '', this.cuenta(), this.vigilanteService.actor()?.sub ?? ''),
  );
  protected readonly todos = computed(() => [...this.cambios(), ...this.cambiosC().map((c) => c.campo)]);
  protected readonly pendiente = computed(() => {
    const p = problemaPersona(this.datos(), this.relojService.ahora(), (t, n) => {
      const x = this.consultaUsuariosService.porDocumento(t, n);
      return x && x.sub !== this.sub() ? x : undefined;
    });
    if (p) return `Para continuar: ${p.charAt(0).toLowerCase()}${p.slice(1)}`;
    if (!this.correoLimpio()) return 'Para continuar, escribe el correo.';
    if (this.errCorreo() || !FORMA_CORREO.test(this.correoLimpio())) return 'Para continuar, revisa el correo.';
    if (this.problemaCorreoPersonal()) return 'Para continuar, revisa el correo personal.';
    if (this.cambiosC().length && this.efecto().problema) return 'Para continuar, revisa el tipo, la unidad o el cargo.';
    if (!this.todos().length) return 'Todavía no cambiaste ningún dato.';
    return '';
  });

  ngOnInit(): void {
    const sub = this.refsService.resolver('identidad', this.ref());
    const i = sub ? this.consultaUsuariosService.identidad(sub) : undefined;
    if (!i) return this.refsService.rechazar(this.ref(), this.vigilanteService.actor());
    if (!this.permisosService.puede(this.vigilanteService.actor()?.sub ?? '', 'identidades.editar', i) || i.estado === 'baja') {
      this.permisosService.denegar(this.vigilanteService.actor()!, 'editar los datos de un usuario fuera de su alcance', i);
      void this.router.navigate(['/acceso-denegado'], { queryParams: { motivo: 'permiso' } });
      return;
    }
    this.sub.set(sub);
    const previo = this.b() ? this.borradoresService.leer<BorradorPersona>(this.b()!, 'persona') : null;
    if (previo && previo.sub === sub) {
      this.datos.set(previo.persona);
      this.correo.set(previo.correo);
      this.correoPersonal.set(previo.correoPersonal ?? '');
      this.foto.set(previo.foto ?? '');
      this.modalidad.set(previo.modalidad ?? '');
    } else {
      this.datos.set(datosDe(i));
      this.correo.set(i.correo);
      this.correoPersonal.set(i.correoPersonal ?? '');
      this.foto.set(i.foto ?? '');
      this.modalidad.set(i.modalidad ?? '');
    }
    const c = previo && previo.sub === sub && previo.cuenta ? previo.cuenta : i;
    this.tipo.set(c.tipo);
    this.unidad.set(c.unidad);
    this.cargo.set(c.cargo ?? '');
    this.volverA.set(volverSeguro(this.volver()) ?? (previo && previo.sub === sub ? volverSeguro(previo.volver) : undefined));
    this.interfazService.fijar('Editar datos', [
      MIGA_ADMIN,
      MIGA_USUARIOS,
      { t: i.nombre, url: `/admin/identidades/${this.ref()}` },
      { t: 'Editar datos' },
    ]);
  }

  protected perfilNombre(id: string): string {
    return this.perfilesService.perfil(id)?.nombre ?? id;
  }

  protected appNombre(id: string): string {
    const p = this.perfilesService.perfil(id);
    return (p && this.consultaAplicativosService.cliente(p.app)?.nombre) ?? 'la consola';
  }

  protected elegirTipo(valor: string): void {
    const tipo = this.tiposUsuarioService.tipo(valor);
    if (tipo) this.tipo.set(tipo.id);
  }

  protected agregarModalidad(nombre: string): void {
    try {
      const it = this.catalogosService.agregar('modalidad', nombre, this.vigilanteService.actor()!);
      this.modalidad.set(it.id);
      this.interfazService.avisar(`Se agregó ${it.nombre} a las modalidades de trabajo.`, 'ok');
    } catch (e) {
      this.interfazService.avisar((e as Error).message, 'peligro');
    }
  }

  protected continuar(): void {
    this.error.set('');
    this.correoVisto.set(true);
    if (this.pendiente()) return this.error.set(this.pendiente());
    const b: BorradorPersona = {
      sub: this.sub()!,
      persona: limpiarPersona(this.datos()),
      correo: this.correoLimpio(),
      correoPersonal: this.correoPersonalLimpio() || undefined,
      foto: this.foto() || undefined,
      modalidad: this.modalidad() || undefined,
      ...(this.cambiosC().length ? { cuenta: { tipo: this.tipo(), unidad: this.unidad().trim(), cargo: this.cargo().trim() } } : {}),
      ...(this.volverA() ? { volver: this.volverA() } : {}),
    };
    const id = this.borradoresService.guardar('persona', b);
    void this.router.navigateByUrl(this.accionesService.url('editar-persona', id));
  }
}

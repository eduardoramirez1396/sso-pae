import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { UnidadRapida } from '@features/unidades/components/unidad-rapida/unidad-rapida';
import { UnidadesService } from '@features/unidades/services/unidades.service';
import { opcionesDe } from '@features/unidades/utils/opciones-unidad.util';
import { ambitoDe } from '@features/unidades/utils/unidad.util';
import { Ayuda } from '@shared/ui/ayuda/ayuda';
import { AYUDA } from '@shared/ui/ayuda/textos-ayuda.data';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { DatosPersonaCampos } from '../../components/datos-persona/datos-persona';
import { FotoPerfil } from '../../components/foto-perfil/foto-perfil';
import { PasosAlta } from '../../components/pasos-alta/pasos-alta';
import { MIGA_USUARIOS } from '../../data/migas.data';
import { AccesoAutomatico } from '../../models/acceso-automatico.model';
import { BorradorIdentidad } from '../../models/borradores-usuario.model';
import { TipoUsuarioId } from '../../models/tipo-usuario.model';
import { ConsultaUsuariosService } from '../../services/consulta-usuarios.service';
import { TiposUsuarioService } from '../../services/tipos-usuario.service';
import { DOMINIO_PAE, errorCorreoPersonal } from '../../utils/contacto.util';
import { documentoTexto, nombreCompleto, separarNombre, sugerirUsuario } from '../../utils/nombre.util';
import { limpiarPersona, problemaPersona } from '../../utils/persona.util';
import { BusquedaDocumentoStore } from './busqueda-documento.store';
import { BusquedaDocumento } from './busqueda-documento/busqueda-documento';
import { VistaPreviaCuenta } from './vista-previa-cuenta/vista-previa-cuenta';

@Component({
  selector: 'app-identidad-nueva',
  imports: [
    Encabezado,
    FormsModule,
    RouterLink,
    Icono,
    Selector,
    BusquedaDocumento,
    Ayuda,
    UnidadRapida,
    DatosPersonaCampos,
    PasosAlta,
    FotoPerfil,
    VistaPreviaCuenta,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './usuario-nuevo.html',
  providers: [BusquedaDocumentoStore],
})
export class IdentidadNueva implements OnInit {
  private readonly politicasService = inject(PoliticasService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly accionesService = inject(AccionesService);
  private readonly borradoresService = inject(BorradoresService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);
  protected readonly catalogosService = inject(CatalogosService);
  private readonly relojService = inject(RelojService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  protected readonly busqueda = inject(BusquedaDocumentoStore);

  readonly desde = input<string>();
  readonly borrador = input<string | undefined>(undefined, { alias: 'b' });

  private readonly ctx = this.vigilanteService.contexto;
  protected readonly esOrg = computed(() => this.ctx().rol === 'organizador');
  protected readonly puedeAsignar = computed(() => this.ctx().permisos.has('accesos.asignar'));
  protected readonly tipos = computed(() =>
    this.tiposUsuarioService.activos().filter((t) => !this.esOrg() || this.ctx().delegacion?.tipos.includes(t.id)),
  );
  protected readonly tipo = signal<TipoUsuarioId>('personal_pae');
  protected readonly unidad = signal('');
  protected readonly politicaSel = computed(() => this.politicasService.politica(this.tipo()));
  protected readonly nombreTipoSel = computed(() => this.tiposUsuarioService.nombre(this.tipo()));
  protected readonly error = signal('');
  protected readonly AYUDA = AYUDA;
  protected readonly cargo = signal('');
  private readonly reglasAutomaticas = computed(() => {
    const ahora = Date.now();
    const t = this.tipo();
    const u = this.unidad();
    const c = this.cargo().trim();
    return this.consultaAccesosService
      .reglas()
      .filter(
        (r) =>
          r.estado === 'vigente' &&
          r.automatica &&
          (!r.hasta || r.hasta > ahora) &&
          (!r.tipos.length || r.tipos.includes(t)) &&
          (!r.unidades.length || r.unidades.includes(u) || r.unidades.includes(ambitoDe(u))) &&
          (!r.cargos?.length || r.cargos.includes(c)) &&
          !!this.perfilesService.perfil(r.perfil)?.tipos.includes(t) &&
          !this.consultaAplicativosService.deBaja(this.perfilesService.perfil(r.perfil)!.app),
      );
  });
  protected readonly automaticos = computed<AccesoAutomatico[]>(() =>
    this.reglasAutomaticas().map((r) => {
      const perfil = this.perfilesService.perfil(r.perfil);
      const app = perfil?.app ?? '';
      return {
        id: r.id,
        perfil: perfil?.nombre ?? r.perfil,
        app: this.consultaAplicativosService.nombreApp(app),
        motivo: r.cargos?.length ? `por ser ${r.cargos.join(', ')}` : `grupo ${r.id}`,
      };
    }),
  );
  protected readonly puedeCrearUnidad = computed(() => !this.esOrg() && this.ctx().permisos.has('unidades'));
  protected readonly unidadNueva = signal<string | null>(null);
  protected readonly opcionesTipo = computed<OpcionSelector[]>(() =>
    this.tipos().map((t) => ({ valor: t.id, etiqueta: t.nombre, grupo: t.externo ? 'Externos' : 'Internos' })),
  );
  protected readonly opcionesUnidad = computed(() =>
    this.esOrg() ? opcionesDe(this.ctx().unidades!) : opcionesDe(this.unidadesService.unidadesActivas().map((u) => u.nombre)),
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
  protected readonly modalidad = signal('');
  protected readonly opcionesModalidad = computed<OpcionSelector[]>(() => this.catalogosService.opciones('modalidad'));
  protected readonly puedeCatalogo = computed(() => this.ctx().permisos.has('catalogos'));
  private readonly volver = signal('');
  protected readonly cancelar = computed(() => this.volver() || '/admin/identidades');
  protected readonly nombre = computed(() => nombreCompleto(this.busqueda.persona()));
  protected readonly documento = computed(() =>
    documentoTexto({
      tipoDocumento: this.busqueda.persona().tipoDocumento || undefined,
      numeroDocumento: this.busqueda.persona().numeroDocumento,
    }),
  );
  private readonly problemaDatos = computed(() =>
    problemaPersona(this.busqueda.persona(), this.relojService.ahora(), (t, n) => this.consultaUsuariosService.porDocumento(t, n)),
  );
  protected readonly usuario = signal('');
  protected readonly correo = signal('');
  protected readonly correoVisto = signal(false);
  protected readonly correoPersonal = signal('');
  protected readonly correoPersonalVisto = signal(false);
  protected readonly foto = signal('');
  protected readonly DOMINIO_PAE = DOMINIO_PAE;
  protected readonly usuarioSugerido = computed(() =>
    sugerirUsuario(this.busqueda.persona(), (u) => !!this.consultaUsuariosService.porUsuario(u)),
  );
  protected readonly usuarioFinal = computed(() => this.usuario().trim().toLowerCase());
  protected readonly esExternoSel = computed(() => this.tiposUsuarioService.esExterno(this.tipo()));
  protected readonly correoSugerido = computed(() => {
    if (this.esExternoSel()) return '';
    const u = /^[a-z0-9._-]{3,}$/.test(this.usuarioFinal()) ? this.usuarioFinal() : this.usuarioSugerido();
    const c = u ? `${u}@${DOMINIO_PAE}` : '';
    return c && !this.consultaUsuariosService.duenoCorreo(c) ? c : '';
  });
  protected readonly correoFinal = computed(() => this.correo().trim().toLowerCase());
  protected readonly etiquetaCorreo = computed(() => (this.esExternoSel() ? 'Correo principal' : 'Correo institucional'));
  protected readonly correoPersonalFinal = computed(() => this.correoPersonal().trim().toLowerCase());
  private readonly problemaCorreoPersonal = computed(() =>
    errorCorreoPersonal(
      this.correoPersonalFinal(),
      this.correoFinal(),
      this.consultaUsuariosService.duenoCorreo(this.correoPersonalFinal()),
    ),
  );
  protected readonly errCorreoPersonal = computed(() => {
    const e = this.problemaCorreoPersonal();
    return e.startsWith('Revisa') && !this.correoPersonalVisto() ? '' : e;
  });
  protected readonly usuarioDuplicado = computed(() =>
    this.usuarioFinal() ? this.consultaUsuariosService.porUsuario(this.usuarioFinal()) : undefined,
  );
  protected readonly usuarioLibre = computed(() => this.libre(this.usuarioFinal().replace(/\d+$/, '')));
  protected readonly errUsuario = computed(() => {
    const u = this.usuarioFinal();
    if (!u) return '';
    if (!/^[a-z0-9._-]{3,}$/.test(u)) return 'Usa al menos 3 letras, números, punto o guion, sin espacios.';
    const d = this.usuarioDuplicado();
    return d ? `Ya lo usa ${d.nombre}.` : '';
  });
  protected readonly errCorreo = computed(() => {
    const c = this.correoFinal();
    if (!c) return '';
    const d = this.consultaUsuariosService.duenoCorreo(c);
    if (d) return `Ese correo ya lo usa ${d.nombre}.`;
    return this.correoVisto() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c) ? 'Revisa el correo: debe tener la forma nombre@dominio.pe.' : '';
  });
  protected readonly pendiente = computed(() => {
    const datos = this.problemaDatos();
    if (datos) return `Para continuar: ${datos.charAt(0).toLowerCase()}${datos.slice(1)}`;
    const falta = [!this.usuarioFinal() && 'el usuario', !this.correoFinal() && 'el correo', !this.unidad() && 'la unidad'].filter(
      (x): x is string => !!x,
    );
    if (falta.length) return `Para continuar, completa ${falta.join(', ').replace(/, ([^,]*)$/, ' y $1')}.`;
    if (this.errUsuario() || this.errCorreo() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(this.correoFinal()))
      return 'Para continuar, corrige lo marcado en rojo.';
    if (this.problemaCorreoPersonal()) return 'Para continuar, revisa el correo personal.';
    return '';
  });

  ngOnInit(): void {
    this.interfazService.fijar('Nuevo usuario', [MIGA_ADMIN, MIGA_USUARIOS, { t: 'Nuevo usuario' }]);
    this.tipo.set(this.tipos()[0]?.id ?? 'personal_pae');
    if (this.esOrg()) this.cambiarUnidad(this.ctx().unidad!);
    const antes = this.borrador() ? this.borradoresService.leer<BorradorIdentidad>(this.borrador()!, 'identidad') : null;
    if (antes) return this.retomar(antes);
    const previo = this.desde()
      ? this.borradoresService.leer<{ nombre?: string; unidad?: string; volver?: string }>(this.desde()!, 'identidad-previa')
      : null;
    if (previo) {
      if (previo.nombre) this.busqueda.persona.update((d) => ({ ...d, ...separarNombre(previo.nombre!) }));
      if (previo.unidad && !this.esOrg()) this.cambiarUnidad(previo.unidad);
      if (previo.volver?.startsWith('/admin/')) this.volver.set(previo.volver);
    }
  }

  private retomar(b: BorradorIdentidad): void {
    this.busqueda.retomar(b.persona);
    this.usuario.set(b.usuario);
    this.correo.set(b.correo);
    this.correoPersonal.set(b.correoPersonal ?? '');
    this.foto.set(b.foto ?? '');
    this.modalidad.set(b.modalidad ?? '');
    this.cambiarTipo(b.tipo);
    this.cambiarUnidad(b.unidad);
    this.cargo.set(b.cargo);
    if (b.volver?.startsWith('/admin/')) this.volver.set(b.volver);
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

  private libre(base: string): string {
    if (!base) return '';
    let u = base;
    for (let n = 2; this.consultaUsuariosService.porUsuario(u); n++) u = `${base}${n}`;
    return u;
  }

  protected escribirUsuario(v: string): void {
    this.usuario.set(v.toLowerCase().replace(/\s+/g, ''));
  }

  protected usarUsuarioLibre(): void {
    this.usuario.set(this.usuarioLibre());
  }

  protected unidadCreada(nombre: string): void {
    this.unidadNueva.set(null);
    this.cambiarUnidad(nombre);
  }

  protected cancelarUnidad(): void {
    this.unidadNueva.set(null);
    const antes = this.unidad();
    this.unidad.set('');
    setTimeout(() => this.unidad.set(antes));
  }

  protected cambiarTipo(valor: string): void {
    const tipo = this.tiposUsuarioService.tipo(valor);
    if (tipo) this.tipo.set(tipo.id);
  }

  protected cambiarUnidad(u: string): void {
    if (u && !this.unidadesService.unidad(u) && !this.esOrg()) return;
    this.unidad.set(u);
  }

  protected continuar(): void {
    this.error.set('');
    if (this.pendiente()) return this.error.set(this.pendiente());
    const b: BorradorIdentidad = {
      nombre: this.nombre(),
      persona: limpiarPersona(this.busqueda.persona()),
      usuario: this.usuarioFinal(),
      correo: this.correoFinal(),
      tipo: this.tipo(),
      unidad: this.unidad(),
      cargo: this.cargo().trim(),
      perfiles: [],
      ambitos: {},
      modalidad: this.modalidad() || undefined,
      correoPersonal: this.correoPersonalFinal() || undefined,
      foto: this.foto() || undefined,
      automaticos: this.automaticos().map((a) => `${a.perfil} en ${a.app}`),
      volver: this.volver() || undefined,
    };
    if (this.problemaDatos()) return this.error.set(this.problemaDatos());
    if (!b.nombre || !b.usuario || !b.correo) return this.error.set('Completa nombres, usuario y correo.');
    if (!/^[a-z0-9._-]{3,}$/.test(b.usuario)) return this.error.set('El usuario solo admite letras, números, punto y guion.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.correo)) return this.error.set('El correo no tiene un formato válido.');
    if (!b.unidad) return this.error.set('Elige o crea la unidad.');
    if (this.consultaUsuariosService.porUsuario(b.usuario) || this.consultaUsuariosService.duenoCorreo(b.correo))
      return this.error.set('Ya existe un usuario con ese usuario o correo.');
    if (this.problemaCorreoPersonal()) return this.error.set(`Correo personal: ${this.problemaCorreoPersonal()}`);
    const id = this.borradoresService.guardar('identidad', b);
    void this.router.navigateByUrl(this.accionesService.url('crear-identidad', id));
  }
}

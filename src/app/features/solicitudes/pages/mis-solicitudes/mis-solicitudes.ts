import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { fechaHora, hace } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ConsultaAccesosService } from '@features/accesos/services/consulta-accesos.service';
import { QuePermite } from '@features/aplicativos/components/que-permite/que-permite';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { PerfilesService } from '@features/aplicativos/services/perfiles.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { UnidadesService } from '@features/unidades/services/unidades.service';
import { ambitoDe } from '@features/unidades/utils/unidad.util';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Tono } from '@shared/models/tono.model';
import { AreaTexto } from '@shared/ui/area-texto/area-texto';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { ESTADO_SOLICITUD } from '../../data/estado-solicitud.data';
import { SolicitudAcceso } from '../../models/solicitud.model';
import { SolicitudesService } from '../../services/solicitudes.service';

@Component({
  selector: 'app-mis-solicitudes',
  imports: [Encabezado, FormsModule, Selector, Icono, RouterLink, AreaTexto, QuePermite],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mis-solicitudes.html',
})
export class MisSolicitudes implements OnInit {
  private readonly sesionesService = inject(SesionesService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly consultaAccesosService = inject(ConsultaAccesosService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly solicitudesService = inject(SolicitudesService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly accionesService = inject(AccionesService);
  private readonly interfazService = inject(InterfazService);
  private readonly relojService = inject(RelojService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  readonly app = input<string>();

  protected readonly appSel = linkedSignal(() => this.app() ?? '');
  protected readonly perfil = signal('');
  protected readonly ambito = signal('');
  protected readonly justificacion = signal('');
  protected readonly error = signal('');
  protected readonly yo = computed(() => this.sesionesService.personaActual()?.sub ?? '');
  private readonly persona = computed(() => this.sesionesService.personaActual());
  protected readonly externo = computed(() => !!this.persona() && this.tiposUsuarioService.esExterno(this.persona()!.tipo));
  protected readonly opcionesApp = computed<OpcionSelector[]>(() => {
    const t = this.persona()?.tipo;
    return this.consultaAplicativosService
      .clientes()
      .filter(
        (c) =>
          c.estado === 'activo' &&
          this.perfilesService.catalogo().some((p) => p.app === c.clientId && !p.privilegiado && !!t && p.tipos.includes(t)),
      )
      .map((c) => ({ valor: c.clientId, etiqueta: c.nombre, detalle: c.descripcion }));
  });
  protected readonly opcionesPerfil = computed<OpcionSelector[]>(() => {
    const t = this.persona()?.tipo;
    const ya = new Set(this.consultaAccesosService.asignacionesDe(this.yo()).map((a) => a.perfil));
    return this.perfilesService
      .catalogo()
      .filter((p) => p.app === this.appSel() && !p.privilegiado && !!t && p.tipos.includes(t))
      .map((p) => ({
        valor: p.id,
        etiqueta: p.nombre,
        detalle: ya.has(p.id) ? 'Ya lo tienes (puedes pedirlo para otro ámbito)' : p.descripcion,
      }));
  });
  protected readonly opcionesAmbito = computed<OpcionSelector[]>(() => {
    const u = this.persona()?.unidad ?? '';
    const l = [
      ...new Set([ambitoDe(u), ...this.unidadesService.ambitos().filter((x) => this.unidadesService.unidad(x)?.tipo !== 'empresa')]),
    ];
    return l.map((x) => ({ valor: x, etiqueta: x, detalle: x === ambitoDe(u) ? 'Tu unidad' : undefined }));
  });
  protected readonly mias = computed(() =>
    this.solicitudesService.solicitudes().filter((s) => s.sub === this.yo() || s.solicitante === this.yo()),
  );
  protected readonly misAccesos = computed(() =>
    this.consultaAccesosService.asignacionesDe(this.yo()).map((a) => {
      const p = this.perfilesService.perfil(a.perfil);
      return {
        id: a.id,
        perfil: p?.nombre ?? a.perfil,
        app: this.consultaAplicativosService.nombreApp(p?.app ?? ''),
        ambito: a.ambito,
      };
    }),
  );
  protected readonly pendiente = computed(() => {
    if (!this.appSel()) return 'Elige el aplicativo.';
    if (!this.perfil()) return 'Elige el perfil.';
    const amb = this.ambito().trim();
    if (!amb) return 'Elige el ámbito.';
    if (this.consultaAccesosService.asignacionesDe(this.yo()).some((a) => a.perfil === this.perfil() && a.ambito === amb))
      return 'Ya tienes ese perfil en ese ámbito.';
    if (this.mias().some((s) => s.estado === 'pendiente' && s.sub === this.yo() && s.perfil === this.perfil() && s.ambito === amb))
      return 'Ya lo pediste y está pendiente.';
    if (this.justificacion().trim().length < 10) return 'Cuenta para qué lo necesitas (al menos 10 letras).';
    return '';
  });
  protected readonly fh = fechaHora;

  ngOnInit(): void {
    this.ambito.set(ambitoDe(this.persona()?.unidad ?? ''));
    this.interfazService.fijar('Solicitar acceso', [{ t: 'Sistemas', url: '/sistemas' }, { t: 'Solicitar acceso' }]);
  }

  protected perfilSel() {
    return this.perfil() ? this.perfilesService.perfil(this.perfil()) : undefined;
  }

  protected ideas(): string[] {
    const perfil = this.perfilSel()?.nombre ?? 'este perfil';
    const amb = this.ambito().trim() || 'mi unidad';
    const app = this.consultaAplicativosService.cliente(this.appSel())?.nombre ?? 'el aplicativo';
    return [
      `Reemplazo temporal del titular en ${amb} por vacaciones, del 15/12 al 31/12.`,
      `Asumo las funciones de ${perfil} en ${amb} por designación de mi jefatura (memorando).`,
      `Me incorporé hace poco a ${amb} y necesito este perfil para mis tareas diarias.`,
      `Encargatura de funciones mientras dura la licencia del responsable de ${amb}.`,
      `Apoyo temporal a ${amb} por alta carga de trabajo durante el cierre del mes.`,
      `Necesito consultar información de ${app} para elaborar los reportes de mi unidad.`,
      `Cambio de cargo: paso a cumplir las funciones de ${perfil}.`,
      `Debo registrar y dar seguimiento a los procesos que me asignaron en ${amb}.`,
      `Revisión y conformidad de los documentos que llegan a mi bandeja en ${app}.`,
    ];
  }

  protected elegirApp(v: string): void {
    this.appSel.set(v);
    this.perfil.set('');
  }

  protected estado(s: SolicitudAcceso): [string, Tono] {
    return ESTADO_SOLICITUD[s.estado];
  }

  protected perfilNombre(id: string): string {
    return this.perfilesService.perfil(id)?.nombre ?? id;
  }

  protected appDe(perfil: string): string {
    const app = this.perfilesService.perfil(perfil)?.app ?? '';
    return this.consultaAplicativosService.cliente(app)?.nombre ?? app;
  }

  protected nombre(sub: string): string {
    return this.consultaUsuariosService.identidad(sub)?.nombre ?? '—';
  }

  protected hace(t: number): string {
    return hace(t, this.relojService.ahora());
  }

  protected cancelarUrl(id: string): string {
    return this.accionesService.url('cancelar-solicitud', id, 'cuenta');
  }

  protected enviar(): void {
    this.error.set('');
    const yo = this.yo();
    const actor = this.vigilanteService.actor();
    if (!actor) return;
    if (this.pendiente()) return this.error.set(this.pendiente());
    const amb = this.ambito().trim();
    let s;
    try {
      s = this.solicitudesService.solicitar(
        { sub: yo, perfil: this.perfil(), ambito: amb, justificacion: this.justificacion().trim() },
        actor,
      );
    } catch (e) {
      return this.error.set(e instanceof Error ? e.message : 'No se pudo enviar la solicitud.');
    }
    this.interfazService.avisar(`Solicitud ${s.id} enviada. Te avisaremos cuando la decidan.`, 'ok');
    this.perfil.set('');
    this.justificacion.set('');
  }
}

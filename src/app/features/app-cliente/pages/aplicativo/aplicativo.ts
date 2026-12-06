import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { decodificarJwt } from '@core/cripto/jwt.util';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { duracion } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { ModuloApp } from '@features/aplicativos/models/estructura.model';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';
import { EstructurasService } from '@features/aplicativos/services/estructuras.service';
import { SelectorPerfil } from '@features/permisos/components/selector-perfil/selector-perfil';
import { OpcionPerfil } from '@features/permisos/models/opcion-perfil.model';
import { AutorizacionService } from '@features/permisos/services/autorizacion.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Cargando } from '@shared/ui/cargando/cargando';
import { Icono } from '@shared/ui/icono/icono';
import { esperar } from '@shared/utils/esperar.util';
import { TEMAS } from '../../data/temas.data';
import { RespuestaPermiso } from '../../models/respuesta-permiso.model';
import { OidcClienteService } from '../../services/oidc-cliente.service';
import { ModulosAplicativo } from './modulos-aplicativo/modulos-aplicativo';
import { PanelRespuesta } from './panel-respuesta/panel-respuesta';
import { TrazaIngreso } from './traza-ingreso/traza-ingreso';

@Component({
  selector: 'app-aplicativo',
  imports: [Cargando, Icono, ModulosAplicativo, PanelRespuesta, RouterLink, SelectorPerfil, TrazaIngreso],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './aplicativo.html',
})
export class Aplicativo implements OnInit {
  private readonly oidcClienteService = inject(OidcClienteService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly estructurasService = inject(EstructurasService);
  private readonly autorizacionService = inject(AutorizacionService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  protected readonly relojService = inject(RelojService);

  readonly clientId = input.required<string>();
  readonly entrar_ = input<string>(undefined, { alias: 'entrar' });
  readonly ok = input<string>();

  protected readonly cargando = signal('');
  protected readonly error = signal('');
  protected readonly probando = signal<string | null>(null);
  protected readonly ultima = signal<string | null>(null);
  protected readonly cambiando = signal<string | null>(null);
  protected readonly vista = signal<'trabajo' | 'ingreso'>('trabajo');
  protected readonly decision = signal<RespuestaPermiso | null>(null);
  protected readonly cliente = computed(() => {
    const c = this.consultaAplicativosService.cliente(this.clientId());
    return c?.ejecutable ? c : undefined;
  });
  protected readonly tema = computed(() => TEMAS[this.cliente()?.color ?? 'violeta']);
  protected readonly sesion = computed(() => this.oidcClienteService.sesionValida(this.clientId()));
  protected readonly aviso = computed(() => (this.sesion() ? null : this.oidcClienteService.motivoInvalida(this.clientId())));
  protected readonly traza = computed(() => this.oidcClienteService.estado(this.clientId()).traza);
  protected readonly mensaje = computed(() => (this.ok() ? 'Ingresaste sin volver a escribir tu contraseña.' : ''));
  private readonly miApp = computed(() => this.sesion()?.contexto?.aplicativos.find((a) => a.client_id === this.clientId()));
  protected readonly opciones = computed<OpcionPerfil[]>(() =>
    (this.miApp()?.perfiles ?? []).map((p) => ({
      clave: p.asignacion,
      app: this.clientId(),
      perfil: p.codigo,
      nombre: p.nombre,
      ambito: p.ambito,
      descripcion: '',
      privilegiado: false,
      permisos: p.permisos.length,
    })),
  );
  protected readonly activa = computed(() => {
    const ops = this.opciones();
    const clave = this.miApp()?.perfil_activo;
    return ops.find((o) => o.clave === clave) ?? (ops.length === 1 ? ops[0] : undefined);
  });
  protected readonly permitidas = computed(
    () => new Set(this.miApp()?.perfiles.find((p) => p.asignacion === this.activa()?.clave)?.permisos ?? []),
  );
  protected readonly modulos = computed<ModuloApp[]>(() =>
    this.estructurasService
      .estructura(this.clientId())
      .filter((m) => m.estado === 'activo')
      .map((m) => ({
        ...m,
        opciones: m.opciones
          .filter((o) => o.estado === 'activo')
          .map((o) => ({ ...o, acciones: o.acciones.filter((a) => a.estado === 'activo') })),
      })),
  );
  protected readonly alternativa = computed(() => {
    const d = this.decision();
    if (!d || d.permitido) return undefined;
    const clave = this.miApp()?.perfiles.find((p) => p.asignacion !== this.activa()?.clave && p.permisos.includes(d.ruta))?.asignacion;
    return this.opciones().find((o) => o.clave === clave);
  });
  protected readonly carga = computed(() => {
    const t = this.sesion()?.id_token;
    return t ? JSON.stringify(decodificarJwt(t)?.carga, null, 2) : '';
  });
  protected readonly dur = duracion;

  async ngOnInit(): Promise<void> {
    document.title = `${this.cliente()?.nombre ?? 'Aplicativo'} · ejemplo`;
    if (this.entrar_() && !this.sesion() && this.cliente()) await this.entrar();
    else if (this.entrar_()) {
      await this.oidcClienteService.refrescarContexto(this.clientId());
      void this.router.navigate(['/app', this.clientId()], { replaceUrl: true });
    }
  }

  protected tipo(t: string): string {
    return this.tiposUsuarioService.nombre(t);
  }

  protected iniciales(n: string): string {
    return n
      .split(/\s+/)
      .slice(0, 2)
      .map((x) => x[0])
      .join('')
      .toUpperCase();
  }

  protected async entrar(): Promise<void> {
    this.error.set('');
    this.oidcClienteService.salirLocal(this.clientId());
    this.cargando.set('Preparando PKCE y redirigiendo al ingreso único…');
    await esperar(450);
    await this.oidcClienteService.iniciar(this.clientId());
  }

  protected salirLocal(): void {
    this.oidcClienteService.salirLocal(this.clientId());
    this.decision.set(null);
  }

  protected async elegir(clave: string): Promise<void> {
    const s = this.sesion();
    if (!s) return;
    this.cambiando.set(clave);
    await esperar(600);
    const ok = await this.autorizacionService.elegirConToken(s.access_token, this.clientId(), clave);
    await this.oidcClienteService.refrescarContexto(this.clientId());
    this.cambiando.set(null);
    if (!ok) this.interfazService.avisar('Ya no tienes ese perfil. Elige otro.', 'peligro');
  }

  protected async probar(ruta: string): Promise<void> {
    const s = this.sesion();
    if (!s) return;
    this.probando.set(ruta);
    await esperar(380);
    const r = await this.autorizacionService.decidir(s.access_token, this.clientId(), ruta);
    this.decision.set({ ruta, permitido: r.permitido, status: r.status, pasos: r.pasos });
    this.ultima.set(ruta);
    this.probando.set(null);
    await this.oidcClienteService.refrescarContexto(this.clientId());
  }
}

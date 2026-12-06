import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Icono } from '../../ui/icono';
import { Cargando, esperar } from '../../ui/comunes';
import { OidcCliente } from '../../nucleo/oidc-cliente';
import { Idp } from '../../nucleo/idp';
import { PasoDecision, SegApi } from '../../nucleo/seg-api';
import { pestana } from '../../nucleo/persistencia';
import { decodificarJwt } from '../../nucleo/cripto';
import { duracion, Reloj } from '../../nucleo/reloj';
import { nombreTipo } from '../../nucleo/semilla';
import { ModuloApp, OpcionPerfil, TipoUsuarioId } from '../../nucleo/modelo';
import { Interfaz } from '../../nucleo/ui-estado';
import { CambioPerfil, SelectorPerfil } from '../../ui/perfiles';

const TEMA: Record<string, { barra: string; acento: string; suave: string }> = {
  violeta: { barra: 'bg-marca-600', acento: 'text-marca-700', suave: 'bg-marca-50' },
  turquesa: { barra: 'bg-teal-600', acento: 'text-teal-700', suave: 'bg-teal-50' },
  ambar: { barra: 'bg-amber-500', acento: 'text-amber-700', suave: 'bg-amber-50' },
  cielo: { barra: 'bg-sky-600', acento: 'text-sky-700', suave: 'bg-sky-50' },
  rosa: { barra: 'bg-rose-500', acento: 'text-rose-700', suave: 'bg-rose-50' },
};

/** Un aplicativo cliente de ejemplo (otro dominio): usa OIDC con PKCE contra el ingreso único. */
@Component({
  selector: 'app-aplicativo',
  imports: [RouterLink, Icono, Cargando, SelectorPerfil, CambioPerfil],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (cliente(); as c) {
      <div class="min-h-dvh bg-fondo">
        <header class="sticky top-0 z-20 text-white" [class]="tema().barra">
          <div class="flex h-14 items-center gap-2.5 px-3 sm:px-5">
            <span class="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/20"><app-icono n="capas" [tam]="18" /></span>
            <b class="truncate">{{ c.nombre }}</b>
            <span class="ml-auto"></span>
            @if (sesion() && opciones().length > 1 && activa()) {
              <app-cambio-perfil [opciones]="opciones()" [actual]="activa()?.clave" [ocupado]="cambiando()" [claro]="true" (cambio)="elegir($event)" />
            } @else if (sesion(); as s) {
              <span class="hidden truncate text-[13px] sm:inline">{{ s.nombre }}</span>
            }
            <a routerLink="/inicio" class="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-[13px] text-white/90 hover:bg-white/15" aria-label="Volver al SGI-PAE"><app-icono n="chevron-izq" [tam]="16" /><span class="hidden sm:inline">SGI-PAE</span></a>
          </div>
        </header>

        <main class="vt-contenido p-3 sm:p-4 lg:px-5">
          @if (cargando()) {
            <div class="tarjeta tarjeta-cuerpo mx-auto mt-10 max-w-md text-center">
              <app-cargando [tam]="22" />
              <p class="mt-2 text-tinta-2">{{ cargando() }}</p>
            </div>
          } @else if (!sesion()) {
            <div class="mx-auto mt-6 max-w-md">
              <div class="tarjeta tarjeta-cuerpo text-center">
                <span class="mx-auto inline-flex size-12 items-center justify-center rounded-2xl" [class]="tema().suave + ' ' + tema().acento"><app-icono n="capas" [tam]="24" /></span>
                <h1 class="mt-3 text-[20px] font-semibold">{{ c.nombre }}</h1>
                <p class="mt-1 text-tinta-2">{{ c.descripcion }}</p>
                @if (aviso()) {
                  <p class="aviso-alerta mt-4 text-left"><app-icono n="info" />{{ aviso() }}</p>
                }
                @if (error()) {
                  <p class="aviso-peligro mt-4 text-left"><app-icono n="alerta" />{{ error() }}</p>
                }
                <button type="button" class="btn-primario mt-5 w-full" (click)="entrar()"><app-icono n="entrar" [tam]="17" /> Ingresar con el SGI-PAE</button>
              </div>
            </div>
          } @else if (sesion(); as s) {
            @if (!activa() && opciones().length > 1) {
              <div class="mx-auto mt-4 max-w-2xl animar-aparecer">
                <div class="tarjeta tarjeta-cuerpo">
                  <div class="mb-4 flex items-center gap-3">
                    <span class="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-[15px] font-semibold" [class]="tema().suave + ' ' + tema().acento">{{ iniciales(s.nombre) }}</span>
                    <div class="min-w-0">
                      <h1 class="text-[18px] font-semibold">Hola, {{ s.nombre }}</h1>
                      <p class="text-[13.5px] text-tinta-2">¿Con qué perfil vas a trabajar en {{ c.nombre }}?</p>
                    </div>
                  </div>
                  <app-selector-perfil [opciones]="opciones()" [ocupado]="cambiando()" (elegido)="elegir($event)" />
                </div>
              </div>
            } @else if (!opciones().length) {
              <div class="tarjeta tarjeta-cuerpo mx-auto mt-6 max-w-md text-center">
                <span class="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700"><app-icono n="candado" [tam]="22" /></span>
                <h1 class="mt-3 text-[18px] font-semibold">Sin perfil en este aplicativo</h1>
                <p class="mt-1 text-[13.5px] text-tinta-2">Pide el perfil que necesitas desde el SGI-PAE. Lo decide un administrador de accesos o el responsable de accesos de tu unidad, y te llega un aviso.</p>
                <div class="mt-4 flex flex-wrap justify-center gap-2">
                  <button type="button" class="btn btn-sm" (click)="salirLocal()"><app-icono n="salir" [tam]="15" /> Salir de aquí</button>
                  <a routerLink="/solicitudes" [queryParams]="{ app: clientId() }" class="btn-primario btn-sm"><app-icono n="enviar" [tam]="15" /> Solicitar acceso</a>
                </div>
              </div>
            } @else {
              @if (mensaje()) {
                <p class="aviso-ok mb-3 animar-aparecer"><app-icono n="check" />{{ mensaje() }}</p>
              }
              <div class="pestanas mb-4" role="tablist">
                <button type="button" role="tab" class="pestana" [class.activa]="vista() === 'trabajo'" [attr.aria-selected]="vista() === 'trabajo'" (click)="vista.set('trabajo')"><app-icono n="rejilla" [tam]="15" /> Mi trabajo</button>
                <button type="button" role="tab" class="pestana" [class.activa]="vista() === 'ingreso'" [attr.aria-selected]="vista() === 'ingreso'" (click)="vista.set('ingreso')"><app-icono n="llave" [tam]="15" /> Cómo entraste</button>
              </div>

              @if (vista() === 'trabajo') {
                <div class="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
                  <div class="columna space-y-4">
                    <section class="tarjeta tarjeta-cuerpo animar-aparecer">
                      <div class="flex flex-wrap items-start gap-3">
                        <span class="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-[15px] font-semibold" [class]="tema().suave + ' ' + tema().acento">{{ iniciales(s.nombre) }}</span>
                        <div class="min-w-0 flex-1">
                          <h1 class="text-[18px] font-semibold">Hola, {{ s.nombre }}</h1>
                          <p class="text-[13px] text-tinta-2">Trabajas como <b>{{ activa()?.nombre }}</b> · {{ activa()?.ambito }}</p>
                        </div>
                        <div class="flex flex-wrap gap-2">
                          <button type="button" class="btn btn-sm" (click)="salirLocal()"><app-icono n="salir" [tam]="15" /> Salir de aquí</button>
                          <a routerLink="/sso/salir" [queryParams]="{ client_id: c.clientId, post_logout_redirect_uri: '/app/' + c.clientId }" class="btn-peligro-suave btn-sm"><app-icono n="salir" [tam]="15" /> Cerrar sesión en todo</a>
                        </div>
                      </div>
                      <dl class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div class="rounded-lg bg-slate-50 px-3 py-2"><dt class="text-[11.5px] text-tenue">Tipo</dt><dd class="truncate text-[13px] font-medium">{{ tipo(s.tipo) }}</dd></div>
                        <div class="rounded-lg bg-slate-50 px-3 py-2"><dt class="text-[11.5px] text-tenue">Ingresó con</dt><dd class="mono truncate text-[12.5px]">{{ s.amr.join(' + ') }}</dd></div>
                        <div class="rounded-lg bg-slate-50 px-3 py-2"><dt class="text-[11.5px] text-tenue">Permisos</dt><dd class="text-[13px] font-medium num">{{ permitidas().size }}</dd></div>
                        <div class="rounded-lg bg-slate-50 px-3 py-2"><dt class="text-[11.5px] text-tenue">Credencial vence en</dt><dd class="text-[13px] font-medium num">{{ dur(s.exp * 1000 - reloj.ahoraSig()) }}</dd></div>
                      </dl>
                    </section>

                    <div class="escalonar grid gap-3 lg:grid-cols-2">
                      @for (m of modulos(); track m.codigo) {
                        <section class="tarjeta overflow-hidden">
                          <header class="flex items-center gap-2 border-b border-linea px-4 py-2.5">
                            <span class="chip-nivel">{{ m.codigo }}</span>
                            <h2 class="truncate text-[14px] font-semibold">{{ m.nombre }}</h2>
                          </header>
                          <ul class="divide-y divide-linea">
                            @for (o of m.opciones; track o.codigo) {
                              <li class="px-4 py-2.5">
                                <p class="text-[13px] font-medium text-tinta-2">{{ o.nombre }}</p>
                                <div class="mt-1.5 flex flex-wrap gap-1.5">
                                  @for (a of o.acciones; track a.codigo) {
                                    @let ruta = m.codigo + '/' + o.codigo + '/' + a.codigo;
                                    <button type="button" class="btn btn-sm" [class.text-tenue]="!permitidas().has(ruta)" [class.btn-cargando]="probando() === ruta" [class.ring-2]="ultima() === ruta" [class.ring-marca-200]="ultima() === ruta" [disabled]="!!probando()" (click)="probar(ruta)" [attr.title]="ruta">
                                      <app-icono [n]="permitidas().has(ruta) ? 'check' : 'candado'" [tam]="13" [class]="permitidas().has(ruta) ? 'text-marca-600' : 'text-tenue'" /> {{ a.nombre }}
                                    </button>
                                  }
                                </div>
                              </li>
                            }
                          </ul>
                        </section>
                      }
                    </div>
                  </div>

                  <aside class="columna" aria-live="polite">
                    @if (decision(); as d) {
                      <section class="tarjeta animar-aparecer overflow-hidden" [class.border-red-200]="!d.permitido">
                        <header class="flex items-center gap-3 px-4 py-3" [class]="d.permitido ? 'bg-emerald-50' : 'bg-red-50'">
                          <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-full" [class]="d.permitido ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'"><app-icono [n]="d.permitido ? 'check' : 'x'" [tam]="18" /></span>
                          <div class="min-w-0 flex-1">
                            <b class="block text-[15px]" [class]="d.permitido ? 'text-emerald-800' : 'text-red-800'">{{ d.permitido ? 'Permitido' : 'Denegado' }}</b>
                            <span class="mono block truncate text-[12px] text-tinta-2">{{ d.ruta }}</span>
                          </div>
                          <span class="mono text-[12px]" [class]="d.status === 200 ? 'i-ok' : 'i-peligro'">{{ d.status }}</span>
                        </header>
                        <ol class="space-y-2 px-4 py-3 text-[13px]">
                          @for (p of d.pasos; track p.n) {
                            <li class="flex gap-2"><span class="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full" [class]="p.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'"><app-icono [n]="p.ok ? 'check' : 'x'" [tam]="12" /></span>{{ p.texto }}</li>
                          }
                        </ol>
                        @if (alternativa(); as alt) {
                          <div class="border-t border-linea px-4 py-3">
                            <button type="button" class="btn-primario btn-sm w-full" [class.btn-cargando]="cambiando() === alt.clave" [disabled]="!!cambiando()" (click)="elegir(alt.clave, d.ruta)"><app-icono n="cambiar" [tam]="15" /> Cambiar a {{ alt.nombre }}</button>
                          </div>
                        }
                      </section>
                    } @else {
                      <div class="tarjeta tarjeta-cuerpo text-center text-[13px] text-tenue">
                        <app-icono n="play" [tam]="22" class="mx-auto mb-1 text-tenue" />
                        Toca una acción para ver qué responde el seg-api.
                      </div>
                    }
                  </aside>
                </div>
              } @else {
                <div class="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
                  <section class="tarjeta tarjeta-cuerpo animar-aparecer" aria-labelledby="traza-t">
                    <h2 id="traza-t" class="seccion-titulo">OIDC con PKCE, paso a paso</h2>
                    <ol class="mt-4 space-y-4">
                      @for (p of traza(); track $index) {
                        <li class="relative flex gap-3">
                          <span class="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold" [class]="p.ok ? 'bg-marca-50 text-marca-700' : 'bg-red-50 text-red-700'">{{ p.n }}</span>
                          <div class="min-w-0 flex-1">
                            <p class="font-medium">{{ p.titulo }}</p>
                            <p class="text-[13px] text-tinta-2">{{ p.detalle }}</p>
                            @if (p.datos?.length) {
                              <dl class="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 rounded-lg bg-slate-50 p-2.5 text-[12px]">
                                @for (d of p.datos; track d[0]) {
                                  <dt class="mono text-tenue">{{ d[0] }}</dt><dd class="mono break-all">{{ d[1] }}</dd>
                                }
                              </dl>
                            }
                          </div>
                        </li>
                      }
                    </ol>
                  </section>
                  <section class="tarjeta animar-aparecer">
                    <h2 class="seccion-titulo px-4 pt-4">id_token recibido</h2>
                    <pre class="mono mt-3 max-h-[28rem] overflow-auto border-t border-linea p-4 text-[11.5px]">{{ carga() }}</pre>
                  </section>
                </div>
              }
            }
          }
        </main>
      </div>
    } @else {
      <div class="mx-auto mt-16 max-w-md text-center">
        <h1 class="text-[20px] font-semibold">Aplicativo no disponible</h1>
        <p class="mt-1 text-tinta-2">No existe o solo funciona desde el teléfono.</p>
        <a routerLink="/inicio" class="btn-primario mt-4">Volver al SGI-PAE</a>
      </div>
    }
  `,
})
export class Aplicativo implements OnInit {
  private readonly oidc = inject(OidcCliente);
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly ui = inject(Interfaz);
  private readonly router = inject(Router);
  protected readonly reloj = inject(Reloj);
  readonly clientId = input.required<string>();
  readonly entrar_ = input<string>(undefined, { alias: 'entrar' });
  readonly ok = input<string>();
  protected readonly cargando = signal('');
  protected readonly error = signal('');
  protected readonly probando = signal<string | null>(null);
  protected readonly ultima = signal<string | null>(null);
  protected readonly cambiando = signal<string | null>(null);
  protected readonly vista = signal<'trabajo' | 'ingreso'>('trabajo');
  protected readonly decision = signal<{ ruta: string; permitido: boolean; status: number; pasos: PasoDecision[] } | null>(null);

  protected readonly cliente = computed(() => {
    const c = this.idp.cliente(this.clientId());
    return c?.ejecutable ? c : undefined;
  });
  protected readonly tema = computed(() => TEMA[this.cliente()?.color ?? 'violeta']);
  protected readonly sesion = computed(() => this.oidc.sesionValida(this.clientId()));
  protected readonly aviso = computed(() => (this.sesion() ? null : this.oidc.motivoInvalida(this.clientId())));
  protected readonly traza = computed(() => this.oidc.estado(this.clientId()).traza);
  protected readonly mensaje = computed(() => (this.ok() ? 'Ingresaste sin volver a escribir tu contraseña.' : ''));
  /** Lo que el seg-api devolvió para este aplicativo (el aplicativo solo conoce su token y su contexto). */
  private readonly miApp = computed(() => this.sesion()?.contexto?.aplicativos.find((a) => a.client_id === this.clientId()));
  protected readonly opciones = computed<OpcionPerfil[]>(() =>
    (this.miApp()?.perfiles ?? []).map((p) => ({ clave: p.asignacion, app: this.clientId(), perfil: p.codigo, nombre: p.nombre, ambito: p.ambito, descripcion: '', privilegiado: false, permisos: p.permisos.length })),
  );
  protected readonly activa = computed(() => {
    const ops = this.opciones();
    const clave = this.miApp()?.perfil_activo;
    return ops.find((o) => o.clave === clave) ?? (ops.length === 1 ? ops[0] : undefined);
  });
  protected readonly permitidas = computed(() => new Set(this.miApp()?.perfiles.find((p) => p.asignacion === this.activa()?.clave)?.permisos ?? []));
  protected readonly modulos = computed<ModuloApp[]>(() =>
    this.seg
      .estructura(this.clientId())
      .filter((m) => m.estado === 'activo')
      .map((m) => ({ ...m, opciones: m.opciones.filter((o) => o.estado === 'activo').map((o) => ({ ...o, acciones: o.acciones.filter((a) => a.estado === 'activo') })) })),
  );
  /** Si la acción fue denegada pero otro perfil suyo la tiene, se ofrece cambiar. */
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

  async ngOnInit(): Promise<void> {
    document.title = `${this.cliente()?.nombre ?? 'Aplicativo'} · ejemplo`;
    if (this.entrar_() && !this.sesion() && this.cliente()) await this.entrar();
    else if (this.entrar_()) void this.router.navigate(['/app', this.clientId()], { replaceUrl: true });
  }

  protected tipo(t: string): string {
    return nombreTipo(t as TipoUsuarioId);
  }
  protected dur(ms: number): string {
    return duracion(ms);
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
    this.oidc.salirLocal(this.clientId());
    this.cargando.set('Preparando PKCE y redirigiendo al ingreso único…');
    await esperar(450);
    await this.oidc.iniciar(this.clientId());
  }

  protected salirLocal(): void {
    this.oidc.salirLocal(this.clientId());
    this.decision.set(null);
  }

  /** Cambia el perfil activo sin volver a iniciar sesión; si venía de una acción denegada, la vuelve a probar. */
  protected async elegir(clave: string, reintentar?: string): Promise<void> {
    const s = this.sesion();
    if (!s) return;
    this.cambiando.set(clave);
    await esperar(600);
    const ok = await this.seg.elegirConToken(s.access_token, this.clientId(), clave);
    await this.oidc.refrescarContexto(this.clientId());
    this.cambiando.set(null);
    if (!ok) {
      this.ui.avisar('No se pudo cambiar de perfil', 'peligro');
      return;
    }
    this.ui.avisar(`Ahora trabajas como ${this.activa()?.nombre ?? 'otro perfil'}`, 'ok');
    this.decision.set(null);
    if (reintentar) await this.probar(reintentar);
  }

  protected async probar(ruta: string): Promise<void> {
    const s = this.sesion();
    if (!s) return;
    this.probando.set(ruta);
    await esperar(380);
    const r = await this.seg.decidir(s.access_token, this.clientId(), ruta);
    this.decision.set({ ruta, permitido: r.permitido, status: r.status, pasos: r.pasos });
    this.ultima.set(ruta);
    this.probando.set(null);
    await this.oidc.refrescarContexto(this.clientId());
  }
}

/** La dirección de retorno del aplicativo: recibe el código y lo canjea. */
@Component({
  selector: 'app-aplicativo-callback',
  imports: [Cargando, RouterLink, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex min-h-dvh items-center justify-center bg-fondo p-4">
      <div class="tarjeta tarjeta-cuerpo w-full max-w-md text-center">
        @if (!error()) {
          <app-cargando [tam]="22" />
          <p class="mt-2 font-medium">{{ paso() }}</p>
          <p class="text-[12.5px] text-tenue">{{ nombre() }}</p>
        } @else {
          <span class="mx-auto inline-flex size-11 items-center justify-center rounded-2xl bg-red-50 text-red-700"><app-icono n="alerta" [tam]="22" /></span>
          <p class="mt-2 font-medium">No se pudo completar el ingreso</p>
          <p class="text-[13px] text-tinta-2">{{ error() }}</p>
          <a [routerLink]="['/app', clientId()]" class="btn mt-4">Volver al aplicativo</a>
        }
      </div>
    </div>
  `,
})
export class AplicativoCallback implements OnInit {
  private readonly oidc = inject(OidcCliente);
  private readonly idp = inject(Idp);
  private readonly router = inject(Router);
  readonly clientId = input.required<string>();
  readonly code = input<string>();
  readonly state = input<string>();
  readonly error_ = input<string>(undefined, { alias: 'error' });
  readonly error_description = input<string>();
  protected readonly paso = signal('Recibiendo el código de autorización…');
  protected readonly error = signal('');
  protected readonly nombre = computed(() => this.idp.cliente(this.clientId())?.nombre ?? '');

  async ngOnInit(): Promise<void> {
    const nota = this.state() ? pestana.leer<{ sesionPrevia: boolean } | null>(`nota:${this.state()}`, null) : null;
    if (this.state()) pestana.borrar(`nota:${this.state()}`);
    await esperar(300);
    this.paso.set('Canjeando el código con el code_verifier…');
    await esperar(350);
    const r = await this.oidc.callback(this.clientId(), { code: this.code(), state: this.state(), error: this.error_(), error_description: this.error_description() }, nota);
    if (!r.ok) {
      this.error.set(r.mensaje);
      return;
    }
    this.paso.set('Validando la firma y pidiendo tus permisos…');
    await esperar(300);
    await this.router.navigate(['/app', this.clientId()], { queryParams: { ok: 1 }, replaceUrl: true });
  }
}

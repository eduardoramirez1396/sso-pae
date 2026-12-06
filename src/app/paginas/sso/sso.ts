import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Icono } from '../../ui/icono';
import { Avatar, Cargando, esperar } from '../../ui/comunes';
import { enmascararCorreo, exigeFactor, Idp, PARAMETROS } from '../../nucleo/idp';
import { Autenticador, Buzon } from '../../nucleo/externos';
import { Demo } from '../../nucleo/demo';
import { duracion, Reloj } from '../../nucleo/reloj';
import { pestana } from '../../nucleo/persistencia';
import { CLAVE_DEMO, PERFILES_RAPIDOS } from '../../nucleo/semilla';
import { pasoTotp, PASO_TOTP } from '../../nucleo/cripto';
import { SegApi } from '../../nucleo/seg-api';
import { Vigilante } from '../../nucleo/vigilante';
import { Interfaz } from '../../nucleo/ui-estado';
import { SelectorPerfil } from '../../ui/perfiles';

/** Marco de las pantallas de ingreso: panel de marca a la izquierda y contenido a la derecha. */
@Component({
  selector: 'app-marco-auth',
  imports: [RouterLink, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex min-h-dvh flex-col lg:grid lg:grid-cols-[minmax(380px,46%)_1fr]">
      <!-- Panel de marca (escritorio) -->
      <aside class="relative hidden overflow-hidden bg-gradient-to-br from-marca-100 via-marca-50 to-acento-50 p-10 lg:flex lg:flex-col xl:p-14">
        <span class="pointer-events-none absolute -top-24 -left-20 size-80 rounded-full bg-marca-200/50" aria-hidden="true"></span>
        <span class="pointer-events-none absolute right-[-60px] bottom-[-80px] size-96 rounded-full bg-acento-100/80" aria-hidden="true"></span>
        <span class="pointer-events-none absolute top-1/3 right-16 size-24 rounded-full bg-acento-50" aria-hidden="true"></span>
        <div class="relative">
          <span class="inline-flex rounded-2xl bg-white px-4 py-3 ring-1 ring-marca-100"><img src="/marca/cabecera-midis-pae.png" alt="Ministerio de Desarrollo e Inclusión Social · Programa de Alimentación Escolar" width="365" height="48" class="h-10 w-auto" /></span>
          <p class="mt-4 leading-tight"><b class="block text-[17px] text-marca-700">SGI-PAE</b><small class="text-[12.5px] text-tinta-2">Sistema de Gestión Integral del PAE</small></p>
        </div>
        <div class="relative my-auto max-w-md">
          <p class="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-[12px] font-medium text-marca-700 ring-1 ring-marca-200"><app-icono n="escudo-check" [tam]="14" /> Ingreso único</p>
          <h2 class="mt-4 text-[34px] leading-[1.1] font-bold tracking-tight text-tinta">Una sola cuenta para todos los aplicativos del PAE</h2>
          <p class="mt-3 text-[15px] text-tinta-2">Entras una vez y pasas de un aplicativo a otro sin volver a escribir tu contraseña.</p>
          <ul class="mt-8 grid gap-3">
            <li class="flex items-center gap-3 rounded-2xl bg-white/70 p-3 ring-1 ring-white"><span class="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-marca-100 text-marca-700"><app-icono n="movil" [tam]="19" /></span><span class="text-[13.5px]"><b class="block text-tinta">Doble factor</b><span class="text-tinta-2">Código al correo o app autenticadora</span></span></li>
            <li class="flex items-center gap-3 rounded-2xl bg-white/70 p-3 ring-1 ring-white"><span class="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-acento-100 text-acento-700"><app-icono n="credencial" [tam]="19" /></span><span class="text-[13.5px]"><b class="block text-tinta">Credencial firmada</b><span class="text-tinta-2">OpenID Connect, PKCE y JWT que vence</span></span></li>
            <li class="flex items-center gap-3 rounded-2xl bg-white/70 p-3 ring-1 ring-white"><span class="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700"><app-icono n="lista" [tam]="19" /></span><span class="text-[13.5px]"><b class="block text-tinta">Todo en la bitácora</b><span class="text-tinta-2">Ingresos, bloqueos y anulaciones</span></span></li>
          </ul>
        </div>
        <p class="relative text-[12px] text-tinta-2">Prototipo con datos ficticios · no envía nada a ningún servidor.</p>
      </aside>

      <!-- Contenido -->
      <div class="flex flex-1 flex-col bg-white lg:bg-white">
        <header class="relative overflow-hidden bg-gradient-to-br from-marca-100 via-marca-50 to-acento-50 px-5 pt-5 pb-10 lg:hidden">
          <span class="pointer-events-none absolute -top-10 -right-8 size-36 rounded-full bg-acento-100/80" aria-hidden="true"></span>
          <div class="relative flex items-center justify-between gap-3">
            <span class="inline-flex min-w-0 rounded-xl bg-white px-2.5 py-2 ring-1 ring-marca-100"><img src="/marca/cabecera-midis-pae.png" alt="Ministerio de Desarrollo e Inclusión Social · Programa de Alimentación Escolar" width="365" height="48" class="h-7 w-auto max-w-full" /></span>
            <a routerLink="/demo" class="shrink-0 rounded-full bg-white/70 px-3 py-1.5 text-[12px] font-medium text-tinta-2 ring-1 ring-white">Demo</a>
          </div>
          <p class="relative mt-3 leading-tight"><b class="text-marca-700">SGI-PAE</b><small class="ml-1 text-[12px] text-tinta-2">· Ingreso único</small></p>
        </header>
        <main class="vt-contenido relative -mt-6 flex flex-1 items-start justify-center rounded-t-3xl bg-white px-4 pt-6 pb-10 sm:px-8 lg:mt-0 lg:items-center lg:rounded-none">
          <div class="w-full" [class.max-w-xl]="ancho()" [class.max-w-md]="!ancho()"><ng-content /></div>
        </main>
        <footer class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 pb-6 text-[12px] text-tenue">
          <span>SGI-PAE · Programa de Alimentación Escolar</span>
        </footer>
      </div>
    </div>
  `,
})
export class MarcoAuth {
  readonly ancho = input(false);
}

// =====================================================================
// Ingreso
// =====================================================================
const GRUPO: Record<string, { etiqueta: string; clase: string }> = {
  personal_pae: { etiqueta: 'Interno', clase: 'bg-marca-50 text-marca-700' },
  personal_campo: { etiqueta: 'Campo', clase: 'bg-sky-50 text-sky-700' },
  miembro_cgc: { etiqueta: 'Externo', clase: 'bg-acento-50 text-acento-700' },
  proveedor: { etiqueta: 'Externo', clase: 'bg-acento-50 text-acento-700' },
};

@Component({
  selector: 'app-ingreso',
  imports: [MarcoAuth, FormsModule, RouterLink, Icono, Avatar, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-marco-auth [ancho]="true">
      <h1 class="text-[26px] leading-tight font-bold tracking-tight">Bienvenido</h1>
      @if (destinoApp(); as app) {
        <p class="mt-1 flex items-center gap-1.5 text-tinta-2"><app-icono n="capas" [tam]="16" /> Ingresa para continuar a <b>{{ app }}</b></p>
      } @else {
        <p class="mt-1 text-tinta-2">Ingresa al Sistema de Gestión Integral del PAE.</p>
      }

      @if (salida()) {
        <div class="aviso-ok animar-aparecer mt-4" role="status"><app-icono n="check" /><span><b>Cerraste sesión.</b> {{ salida() === '-' ? 'No había otros aplicativos abiertos.' : 'También se cerró en: ' + salida() + '.' }}</span></div>
      } @else if (motivo()) {
        <div class="aviso-info animar-aparecer mt-4" role="status"><app-icono n="info" /><span>{{ motivo() }}</span></div>
      }
      @if (idp.directorioCaido()) {
        <div class="aviso-alerta mt-4" role="status"><app-icono n="alerta" /><span>El ingreso con cuenta de red no está disponible en este momento.</span></div>
      }
      @if (error()) {
        <p class="aviso-peligro animar-aparecer mt-4" role="alert"><app-icono n="alerta" />{{ error() }}</p>
      }

      <div class="mt-5 grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1" role="tablist" aria-label="Forma de ingreso">
        <button type="button" role="tab" class="flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-colors" [class]="modo() === 'perfiles' ? 'bg-white text-marca-700 ring-1 ring-linea' : 'text-tinta-2 hover:text-tinta'" [attr.aria-selected]="modo() === 'perfiles'" (click)="modo.set('perfiles')"><app-icono n="clic" [tam]="16" /> Perfiles de prueba</button>
        <button type="button" role="tab" class="flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-colors" [class]="modo() === 'usuario' ? 'bg-white text-marca-700 ring-1 ring-linea' : 'text-tinta-2 hover:text-tinta'" [attr.aria-selected]="modo() === 'usuario'" (click)="modo.set('usuario')"><app-icono n="usuario" [tam]="16" /> Con mi usuario</button>
      </div>

      @if (modo() === 'perfiles') {
        <section class="animar-aparecer mt-4" aria-label="Perfiles de prueba">
          <div class="escalonar grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            @for (p of perfiles(); track p.usuario) {
              <button type="button" class="group relative flex min-h-[132px] flex-col rounded-2xl border border-linea bg-white p-3 text-left transition-all hover:-translate-y-0.5 hover:border-marca-300 hover:bg-marca-50/40 disabled:opacity-60 disabled:hover:translate-y-0" [disabled]="!!cargando()" (click)="rapido(p.usuario)" [attr.aria-label]="'Entrar como ' + p.nombre + ', ' + p.rol">
                <div class="flex items-start justify-between">
                  <app-avatar [nombre]="p.nombre" [tam]="38" />
                  <span class="rounded-full px-2 py-0.5 text-[10.5px] font-semibold" [class]="p.grupo.clase">{{ p.grupo.etiqueta }}</span>
                </div>
                <b class="mt-2.5 block truncate text-[13.5px] leading-tight">{{ p.corto }}</b>
                <span class="mt-0.5 line-clamp-2 text-[12px] leading-snug text-tinta-2">{{ p.rol }}</span>
                <span class="mt-auto flex items-center gap-1 pt-2 text-[11.5px] text-tenue"><app-icono [n]="p.icono" [tam]="13" />{{ p.factor }}</span>
                @if (cargando() === p.usuario) {
                  <span class="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl bg-white/95 px-2 text-center text-[12px] font-medium text-marca-700">
                    <app-cargando [tam]="20" />{{ progreso() }}
                  </span>
                }
              </button>
            }
          </div>
        </section>
      } @else {
        <form class="animar-aparecer mt-4 space-y-3.5" (ngSubmit)="enviar()" novalidate>
          <div>
            <label class="etiqueta requerido" for="usuario">Usuario o correo</label>
            <input id="usuario" name="usuario" class="campo" autocomplete="username" placeholder="nombre.apellido" [(ngModel)]="usuario" required [attr.aria-invalid]="!!error()" />
          </div>
          <div>
            <div class="flex items-center justify-between"><label class="etiqueta requerido" for="clave">Contraseña</label><a routerLink="/sso/recuperar" class="enlace mb-1 text-[12.5px]">¿La olvidaste?</a></div>
            <div class="relative">
              <input id="clave" name="clave" class="campo pr-11" [type]="ver() ? 'text' : 'password'" autocomplete="current-password" [(ngModel)]="clave" required [attr.aria-invalid]="!!error()" />
              <button type="button" class="btn-icono absolute top-0 right-0" [attr.aria-label]="ver() ? 'Ocultar contraseña' : 'Mostrar contraseña'" (click)="ver.set(!ver())"><app-icono [n]="ver() ? 'prohibido' : 'ojo'" [tam]="17" /></button>
            </div>
          </div>
          <button type="submit" class="btn-primario w-full !min-h-11" [disabled]="!!cargando()">
            @if (cargando() === '_form') {
              <app-cargando>Verificando…</app-cargando>
            } @else {
              Ingresar <app-icono n="flecha-der" [tam]="16" />
            }
          </button>
          <p class="rounded-xl bg-acento-50 px-3 py-2.5 text-[12px] text-acento-700">Contraseña de los perfiles de prueba: <code class="mono font-semibold">{{ CLAVE }}</code>. Tras varios intentos fallidos la cuenta se bloquea.</p>
        </form>
      }
    </app-marco-auth>
  `,
})
export class Ingreso implements OnInit {
  protected readonly idp = inject(Idp);
  private readonly demo = inject(Demo);
  private readonly router = inject(Router);
  readonly continuar = input<string>();
  readonly motivo = input<string>();
  readonly salida = input<string>();
  protected readonly CLAVE = CLAVE_DEMO;
  protected usuario = '';
  protected clave = '';
  protected readonly modo = signal<'perfiles' | 'usuario'>('perfiles');
  protected readonly ver = signal(false);
  protected readonly error = signal('');
  protected readonly cargando = signal<string | null>(null);
  protected readonly progreso = signal('');

  protected readonly perfiles = computed(() =>
    PERFILES_RAPIDOS.map((p) => {
      const i = this.idp.porUsuario(p.usuario);
      const pol = i ? this.idp.politica(i.tipo) : null;
      const sinFactor = !!i && !!pol && !exigeFactor(pol) && !i.factor;
      const app = !!i && (i.exigeAutenticador || i.factor === 'app');
      const nombre = i?.nombre ?? p.usuario;
      const partes = nombre.split(' ');
      return {
        ...p,
        nombre,
        corto: partes.length > 2 ? `${partes[0]} ${partes[1]}` : nombre,
        grupo: GRUPO[i?.tipo ?? 'personal_pae'],
        factor: sinFactor ? 'Sin doble factor' : app ? 'App autenticadora' : 'Código al correo',
        icono: sinFactor ? 'candado-abierto' : app ? 'movil' : 'correo',
      };
    }),
  );

  protected readonly destinoApp = computed(() => {
    const c = this.continuar();
    if (!c?.startsWith('/sso/authorize')) return null;
    const id = new URLSearchParams(c.split('?')[1] ?? '').get('client_id');
    return id ? (this.idp.cliente(id)?.nombre ?? null) : null;
  });

  ngOnInit(): void {
    if (this.motivo() || this.idp.motivoUltimoCierre()) this.idp.olvidarCookie();
    if (this.idp.sesionActual() && !this.continuar()) void this.router.navigateByUrl('/inicio');
  }

  protected async rapido(usuario: string): Promise<void> {
    this.error.set('');
    this.cargando.set(usuario);
    const r = await this.demo.entrarRapido(usuario, this.continuar(), (t) => this.progreso.set(t));
    this.cargando.set(null);
    if (!r.ok) {
      this.error.set(r.mensaje);
      return;
    }
    await this.router.navigateByUrl(r.destino);
  }

  protected async enviar(): Promise<void> {
    this.error.set('');
    if (!this.usuario.trim() || !this.clave) {
      this.error.set('Escribe tu usuario y tu contraseña.');
      return;
    }
    this.cargando.set('_form');
    await esperar(350);
    const r = await this.idp.ingresar(this.usuario, this.clave, this.continuar());
    this.cargando.set(null);
    this.clave = '';
    if (r.tipo === 'error' || r.tipo === 'no_disponible') this.error.set(r.mensaje);
    else if (r.tipo === 'factor') await this.router.navigate(['/sso/verificacion']);
    else await this.router.navigateByUrl(r.destino);
  }
}

// =====================================================================
// Segundo factor
// =====================================================================
@Component({
  selector: 'app-verificacion',
  imports: [MarcoAuth, FormsModule, RouterLink, Icono, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-marco-auth [ancho]="true">
      @if (tx(); as t) {
        <a routerLink="/sso/ingreso" class="enlace mb-3 inline-flex items-center gap-1 text-[13px]"><app-icono n="flecha-izq" [tam]="15" /> Volver</a>
        <h1 class="text-[24px] font-semibold tracking-tight">Confirma que eres tú</h1>
        <p class="mt-1 text-tinta-2">Hola, <b>{{ persona()?.nombre }}</b>. Tu política pide un segundo factor en cada ingreso.</p>

        @if (t.metodos.length > 1) {
          <div class="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-linea bg-slate-50 p-1" role="tablist" aria-label="Método">
            @for (m of t.metodos; track m) {
              <button type="button" role="tab" class="flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium" [class.bg-white]="t.metodo === m" [class.ring-1]="t.metodo === m" [class.ring-linea]="t.metodo === m" [class.text-tenue]="t.metodo !== m" [attr.aria-selected]="t.metodo === m" (click)="cambiar(m)">
                <app-icono [n]="m === 'correo' ? 'correo' : 'movil'" [tam]="16" /> {{ m === 'correo' ? 'Código al correo' : 'App autenticadora' }}
              </button>
            }
          </div>
        }

        <div class="mt-4 grid gap-4 md:grid-cols-[1fr_250px]">
          <form class="tarjeta tarjeta-cuerpo" (ngSubmit)="verificar()" novalidate>
            @if (t.metodo === 'correo') {
              <p class="flex items-start gap-2 text-[13.5px] leading-snug text-tinta-2"><app-icono n="correo" [tam]="16" class="mt-0.5 shrink-0" /><span>Enviamos un código de 6 cifras a <b class="break-all text-tinta">{{ correoMasc() }}</b></span></p>
              @if (vigencia() > 0) {
                <p class="mt-1 text-[12.5px] text-tenue">Vence en <b class="num">{{ dur(vigencia()) }}</b> · sirve una sola vez.</p>
              } @else if (t.codigoHash) {
                <p class="mt-1 text-[12.5px] font-medium text-red-700">El código venció. Pide uno nuevo.</p>
              }
            } @else if (t.enrolar) {
              <p class="text-[13.5px] text-tinta-2">Registra tu aplicación autenticadora. Clave de configuración:</p>
              <code class="mono mt-2 block rounded-lg bg-slate-50 p-2 break-all ring-1 ring-linea">{{ t.enrolar }}</code>
              <button type="button" class="btn-suave btn-sm mt-2" (click)="enrolar()"><app-icono n="movil" [tam]="15" /> Agregar a mi app (simulada)</button>
            } @else {
              <p class="flex items-center gap-2 text-[13.5px] text-tinta-2"><app-icono n="movil" [tam]="16" /> Escribe el código de 6 cifras de tu aplicación autenticadora.</p>
            }
            <label class="etiqueta requerido mt-4" for="codigo">Código</label>
            <input id="codigo" name="codigo" class="campo text-center font-mono text-[22px] tracking-[0.5em]" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" [(ngModel)]="codigo" [attr.aria-invalid]="!!error()" aria-describedby="error-codigo" />
            <p id="error-codigo" aria-live="assertive">
              @if (error()) {
                <span class="aviso-peligro animar-aparecer mt-3"><app-icono n="alerta" />{{ error() }}</span>
              }
              @if (info()) {
                <span class="aviso-ok animar-aparecer mt-3"><app-icono n="check" />{{ info() }}</span>
              }
            </p>
            <button type="submit" class="btn-primario mt-4 w-full" [disabled]="cargando() || codigo.length < 6">
              @if (cargando()) {
                <app-cargando>Verificando…</app-cargando>
              } @else {
                Confirmar
              }
            </button>
            @if (t.metodo === 'correo') {
              <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                <button type="button" class="enlace disabled:text-tenue disabled:no-underline" [disabled]="espera() > 0 || reenvios() <= 0" (click)="reenviar()">{{ espera() > 0 ? 'Reenviar en ' + espera() + ' s' : 'Reenviar código' }}</button>
                <span class="text-tenue">Reenvíos disponibles: {{ reenvios() }}</span>
              </div>
            }
          </form>

          <aside class="rounded-xl border border-dashed border-marca-300 bg-marca-50/40 p-3" aria-label="Simulación" data-sin-actividad>
            <p class="ey mb-2 flex items-center gap-1.5 !text-marca-700"><app-icono n="matraz" [tam]="13" /> Simulación</p>
            @if (t.metodo === 'correo') {
              <p class="text-[12px] text-tenue">Bandeja de {{ persona()?.correo }}</p>
              @if (ultimoCorreo(); as c) {
                <div class="mt-2 rounded-lg border border-linea bg-white p-3">
                  <p class="text-[12.5px] font-semibold">{{ c.asunto }}</p>
                  <p class="mt-2 text-center font-mono text-[26px] font-semibold tracking-[0.25em] text-marca-700">{{ c.codigo }}</p>
                  <button type="button" class="btn btn-sm mt-2 w-full" (click)="codigo = c.codigo ?? ''"><app-icono n="copiar" [tam]="14" /> Usar este código</button>
                </div>
              }
              @if (mailpit()) {
                <a href="http://localhost:8025" target="_blank" rel="noopener" class="btn-suave btn-sm mt-2 w-full"><app-icono n="correo" [tam]="14" /> Abrir en Mailpit</a>
                <p class="mt-1 text-center text-[11.5px] text-tenue">También llegó al buzón de pruebas Mailpit.</p>
              }
            } @else {
              <p class="text-[12px] text-tenue">App autenticadora del teléfono</p>
              @if (codigoApp()) {
                <div class="mt-2 rounded-lg border border-linea bg-white p-3 text-center">
                  <p class="text-[12px] text-tenue">SGI-PAE ({{ persona()?.usuario }})</p>
                  <p class="font-mono text-[26px] font-semibold tracking-[0.25em] text-marca-700">{{ codigoApp() }}</p>
                  <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div class="h-full bg-marca-500 transition-[width] duration-1000 ease-linear" [style.width.%]="(restoTotp() / 30) * 100"></div></div>
                  <p class="mt-1 text-[11.5px] text-tenue">Cambia en {{ restoTotp() }} s</p>
                  <button type="button" class="btn btn-sm mt-2 w-full" (click)="codigo = codigoApp()"><app-icono n="copiar" [tam]="14" /> Usar este código</button>
                </div>
              } @else {
                <p class="mt-2 text-[12.5px] text-tinta-2">Todavía no hay una cuenta en la app. Agrégala con el botón de la izquierda.</p>
              }
            }
          </aside>
        </div>
      } @else {
        <div class="tarjeta tarjeta-cuerpo text-center">
          <p class="text-tinta-2">Tu ingreso venció o no empezó en esta pestaña.</p>
          <a routerLink="/sso/ingreso" class="btn-primario mt-3">Volver a ingresar</a>
        </div>
      }
    </app-marco-auth>
  `,
})
export class Verificacion {
  private readonly idp = inject(Idp);
  private readonly buzon = inject(Buzon);
  private readonly autenticador = inject(Autenticador);
  private readonly demo = inject(Demo);
  private readonly reloj = inject(Reloj);
  private readonly router = inject(Router);
  private readonly txId = pestana.leer<string | null>('tx', null);
  protected codigo = '';
  protected readonly error = signal('');
  protected readonly info = signal('');
  protected readonly cargando = signal(false);
  protected readonly codigoApp = signal('');

  protected readonly tx = computed(() => {
    const t = this.idp.tx(this.txId);
    return t && t.vence > this.reloj.ahoraSig() ? t : undefined;
  });
  protected readonly persona = computed(() => (this.tx() ? this.idp.identidad(this.tx()!.sub) : undefined));
  protected readonly correoMasc = computed(() => enmascararCorreo(this.persona()?.correo ?? ''));
  protected readonly ultimoCorreo = computed(() => this.buzon.de(this.persona()?.correo ?? '').find((c) => c.codigo));
  protected readonly mailpit = this.buzon.mailpit;
  protected readonly vigencia = computed(() => Math.max(0, (this.tx()?.codigoVence ?? 0) - this.reloj.ahoraSig()));
  protected readonly espera = computed(() => {
    const u = this.tx()?.ultimoEnvio;
    return u ? Math.max(0, Math.ceil((PARAMETROS.esperaReenvioSeg * 1000 - (this.reloj.ahoraSig() - u)) / 1000)) : 0;
  });
  protected readonly reenvios = computed(() => Math.max(0, PARAMETROS.reenviosMax + 1 - (this.tx()?.envios ?? 0)));
  protected readonly restoTotp = computed(() => PASO_TOTP - (Math.floor(this.reloj.ahoraSig() / 1000) % PASO_TOTP));

  constructor() {
    let paso = -1;
    setInterval(async () => {
      const t = this.tx();
      const p = this.persona();
      if (!t || !p || t.metodo !== 'app') return;
      const actual = pasoTotp(this.reloj.ahora());
      const cuenta = this.autenticador.de(p.usuario);
      if (!cuenta || (t.enrolar && cuenta.secreto !== t.enrolar)) {
        this.codigoApp.set('');
        return;
      }
      if (actual !== paso || !this.codigoApp()) {
        paso = actual;
        this.codigoApp.set(await this.demo.codigoApp(p.usuario, t.enrolar));
      }
    }, 500);
  }

  protected dur(ms: number): string {
    return duracion(ms);
  }

  protected cambiar(m: 'correo' | 'app'): void {
    this.error.set('');
    this.codigo = '';
    this.idp.cambiarMetodo(this.txId!, m);
    if (m === 'correo' && !this.tx()?.codigoHash) void this.reenviar();
  }

  protected enrolar(): void {
    const t = this.tx();
    const p = this.persona();
    if (t?.enrolar && p) {
      this.autenticador.agregar({ etiqueta: `SGI-PAE (${p.usuario})`, usuario: p.usuario, secreto: t.enrolar });
      this.info.set('Cuenta agregada a la app. Escribe el código que muestra.');
    }
  }

  protected async reenviar(): Promise<void> {
    this.error.set('');
    const r = await this.idp.enviarCodigo(this.txId!);
    if (r.ok) this.info.set(r.mensaje);
    else this.error.set(r.mensaje);
  }

  protected async verificar(): Promise<void> {
    this.error.set('');
    this.info.set('');
    this.cargando.set(true);
    await esperar(400);
    const r = await this.idp.verificarFactor(this.txId!, this.codigo);
    this.cargando.set(false);
    this.codigo = '';
    if (r.ok) {
      await this.router.navigateByUrl(r.destino);
      return;
    }
    this.error.set(r.mensaje);
    if (r.reiniciar) setTimeout(() => void this.router.navigate(['/sso/ingreso'], { queryParams: { motivo: r.mensaje } }), 2200);
  }
}

// =====================================================================
// Recuperar y restablecer
// =====================================================================
@Component({
  selector: 'app-recuperar',
  imports: [MarcoAuth, FormsModule, RouterLink, Icono, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-marco-auth>
      <a routerLink="/sso/ingreso" class="enlace mb-3 inline-flex items-center gap-1 text-[13px]"><app-icono n="flecha-izq" [tam]="15" /> Volver</a>
      <h1 class="text-[24px] font-semibold tracking-tight">Recupera tu acceso</h1>
      @if (!enviado()) {
        <p class="mt-1 text-tinta-2">Te enviaremos un enlace de un solo uso para crear una contraseña nueva.</p>
        <form class="tarjeta tarjeta-cuerpo mt-4 space-y-3" (ngSubmit)="enviar()">
          <div><label class="etiqueta requerido" for="ident">Usuario o correo</label><input id="ident" name="ident" class="campo" [(ngModel)]="ident" required autocomplete="username" /></div>
          <button class="btn-primario w-full" type="submit" [disabled]="cargando() || !ident.trim()">
            @if (cargando()) {
              <app-cargando>Enviando…</app-cargando>
            } @else {
              Enviar enlace
            }
          </button>
        </form>
      } @else {
        <div class="aviso-ok animar-aparecer mt-4"><app-icono n="check" /><span>Si los datos corresponden a una cuenta activa, te llegará un correo con las instrucciones. Por seguridad, el mensaje es el mismo exista o no la cuenta.</span></div>
        <a routerLink="/demo" fragment="buzon" class="btn mt-3 w-full"><app-icono n="correo" [tam]="16" /> Abrir el buzón simulado</a>
      }
    </app-marco-auth>
  `,
})
export class Recuperar {
  private readonly idp = inject(Idp);
  protected ident = '';
  protected readonly enviado = signal(false);
  protected readonly cargando = signal(false);
  protected async enviar(): Promise<void> {
    this.cargando.set(true);
    await esperar(600);
    await this.idp.solicitarRecuperacion(this.ident);
    this.cargando.set(false);
    this.enviado.set(true);
  }
}

// =====================================================================
// Primer ingreso con contraseña temporal: debe crear la suya antes de entrar
// =====================================================================
@Component({
  selector: 'app-nueva-clave',
  imports: [MarcoAuth, FormsModule, RouterLink, Icono, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-marco-auth>
      @if (!persona()) {
        <h1 class="text-[22px] font-semibold">Vuelve a ingresar</h1>
        <p class="mt-1 text-tinta-2">Pasó mucho tiempo o abriste esta página directamente.</p>
        <a routerLink="/sso/ingreso" class="btn-primario mt-4">Ir a ingresar</a>
      } @else {
        <h1 class="text-[24px] font-semibold tracking-tight">Crea tu contraseña</h1>
        <p class="mt-1 text-tinta-2">Hola, {{ persona()!.nombre }}. Ingresaste con tu contraseña temporal. Para continuar, crea una propia: solo tú la sabrás.</p>
        <form class="tarjeta tarjeta-cuerpo mt-4 space-y-3" (ngSubmit)="guardar()">
          <div><label class="etiqueta requerido" for="nc1">Contraseña nueva</label><input id="nc1" name="nc1" type="password" class="campo" autocomplete="new-password" [(ngModel)]="nueva" (ngModelChange)="tecla.set($event)" /></div>
          <ul class="space-y-1 text-[12.5px]">
            @for (r of reglas(); track r.texto) {
              <li class="flex items-center gap-1.5" [class.text-emerald-700]="r.ok" [class.text-tenue]="!r.ok"><app-icono [n]="r.ok ? 'check' : 'x'" [tam]="14" />{{ r.texto }}</li>
            }
          </ul>
          <div><label class="etiqueta requerido" for="nc2">Repítela</label><input id="nc2" name="nc2" type="password" class="campo" autocomplete="new-password" [(ngModel)]="repetir" (ngModelChange)="tecla2.set($event)" />
            @if (tecla2() && tecla2() !== tecla()) {
              <p class="error-campo">Las contraseñas no coinciden.</p>
            }
          </div>
          @if (error()) {
            <p class="aviso-peligro"><app-icono n="alerta" />{{ error() }}</p>
          }
          <button class="btn-primario w-full" type="submit" [disabled]="cargando() || !lista()">
            @if (cargando()) {
              <app-cargando>Guardando…</app-cargando>
            } @else {
              Guardar y entrar
            }
          </button>
        </form>
      }
    </app-marco-auth>
  `,
})
export class NuevaClave {
  private readonly idp = inject(Idp);
  private readonly router = inject(Router);
  private readonly txId = pestana.leer<string | null>('tx', null);
  protected nueva = '';
  protected repetir = '';
  protected readonly tecla = signal('');
  protected readonly tecla2 = signal('');
  protected readonly error = signal('');
  protected readonly cargando = signal(false);
  protected readonly persona = computed(() => {
    const tx = this.idp.tx(this.txId);
    return tx?.cambiarClave ? this.idp.identidad(tx.sub) : undefined;
  });
  protected readonly reglas = computed(() => this.idp.reglasClave(this.tecla(), this.persona()));
  protected readonly lista = computed(() => this.reglas().every((r) => r.ok) && this.tecla() === this.tecla2());

  protected async guardar(): Promise<void> {
    this.error.set('');
    // Se revisa otra vez aunque el botón esté apagado.
    if (this.nueva !== this.repetir) return this.error.set('Las contraseñas no coinciden.');
    this.cargando.set(true);
    await esperar(350);
    const r = await this.idp.cambiarClaveInicial(this.txId ?? '', this.nueva);
    this.cargando.set(false);
    if (r.ok) {
      await this.router.navigateByUrl(r.destino);
      return;
    }
    this.error.set(r.mensaje);
    if (r.reiniciar) setTimeout(() => void this.router.navigate(['/sso/ingreso'], { queryParams: { motivo: r.mensaje } }), 2200);
  }
}

@Component({
  selector: 'app-restablecer',
  imports: [MarcoAuth, FormsModule, RouterLink, Icono, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-marco-auth>
      @if (estado() === 'revisando') {
        <p class="text-center text-tenue"><app-cargando>Revisando el enlace…</app-cargando></p>
      } @else if (estado() === 'invalido') {
        <h1 class="text-[22px] font-semibold">El enlace no es válido</h1>
        <p class="mt-1 text-tinta-2">Venció, ya se usó o fue alterado. Pide uno nuevo.</p>
        <a routerLink="/sso/recuperar" class="btn-primario mt-4">Pedir otro enlace</a>
      } @else if (estado() === 'listo') {
        <div class="aviso-ok animar-aparecer"><app-icono n="check" /><span>{{ mensaje() }}</span></div>
        <a routerLink="/sso/ingreso" class="btn-primario mt-4 w-full">Ir a ingresar</a>
      } @else {
        <h1 class="text-[24px] font-semibold tracking-tight">{{ tipo() === 'activar' ? 'Activa tu cuenta' : 'Crea tu contraseña nueva' }}</h1>
        <p class="mt-1 text-tinta-2">Hola, {{ nombre() }}. Solo tú la sabrás: ni el equipo de soporte puede verla.</p>
        <form class="tarjeta tarjeta-cuerpo mt-4 space-y-3" (ngSubmit)="guardar()">
          <div><label class="etiqueta requerido" for="n1">Contraseña nueva</label><input id="n1" name="n1" type="password" class="campo" autocomplete="new-password" [(ngModel)]="nueva" (ngModelChange)="tecla.set($event)" /></div>
          <ul class="space-y-1 text-[12.5px]">
            @for (r of reglas(); track r.texto) {
              <li class="flex items-center gap-1.5" [class.text-emerald-700]="r.ok" [class.text-tenue]="!r.ok"><app-icono [n]="r.ok ? 'check' : 'x'" [tam]="14" />{{ r.texto }}</li>
            }
          </ul>
          <div><label class="etiqueta requerido" for="n2">Repítela</label><input id="n2" name="n2" type="password" class="campo" autocomplete="new-password" [(ngModel)]="repetir" /></div>
          @if (error()) {
            <p class="aviso-peligro"><app-icono n="alerta" />{{ error() }}</p>
          }
          <button class="btn-primario w-full" type="submit" [disabled]="cargando()">
            @if (cargando()) {
              <app-cargando>Guardando…</app-cargando>
            } @else {
              Guardar contraseña
            }
          </button>
        </form>
      }
    </app-marco-auth>
  `,
})
export class Restablecer implements OnInit {
  private readonly idp = inject(Idp);
  readonly t = input<string>();
  protected nueva = '';
  protected repetir = '';
  protected readonly tecla = signal('');
  protected readonly estado = signal<'revisando' | 'invalido' | 'form' | 'listo'>('revisando');
  protected readonly tipo = signal<'recuperar' | 'activar'>('recuperar');
  protected readonly nombre = signal('');
  protected readonly error = signal('');
  protected readonly mensaje = signal('');
  protected readonly cargando = signal(false);
  private persona = computed(() => this.idp.identidades().find((i) => i.nombre === this.nombre()));
  protected readonly reglas = computed(() => this.idp.reglasClave(this.tecla(), this.persona()));

  async ngOnInit(): Promise<void> {
    await esperar(500);
    const r = await this.idp.revisarEnlace(this.t() ?? '');
    if (!r.ok) {
      this.estado.set('invalido');
      return;
    }
    this.tipo.set(r.tipo!);
    this.nombre.set(r.persona?.nombre ?? '');
    this.estado.set('form');
  }

  protected async guardar(): Promise<void> {
    this.error.set('');
    if (this.nueva !== this.repetir) {
      this.error.set('Las contraseñas no coinciden.');
      return;
    }
    this.cargando.set(true);
    const r = await this.idp.restablecer(this.t() ?? '', this.nueva);
    this.cargando.set(false);
    if (!r.ok) this.error.set(r.mensaje);
    else {
      this.mensaje.set(r.mensaje);
      this.estado.set('listo');
    }
  }
}

// =====================================================================
// Endpoint de autorización OIDC (con pantalla de carga)
// =====================================================================
@Component({
  selector: 'app-autorizar',
  imports: [MarcoAuth, RouterLink, Icono, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-marco-auth>
      @if (error(); as e) {
        <div class="tarjeta tarjeta-cuerpo">
          <span class="inline-flex size-11 items-center justify-center rounded-2xl bg-red-50 text-red-700"><app-icono n="alerta" [tam]="22" /></span>
          <h1 class="mt-3 text-[20px] font-semibold">{{ e.titulo }}</h1>
          <p class="mt-1 text-tinta-2">{{ e.mensaje }}</p>
          <p class="mt-2 text-[12px] text-tenue">Código de error: <code class="mono">{{ e.codigo }}</code></p>
          <a routerLink="/inicio" class="btn mt-4">Ir al inicio</a>
        </div>
      } @else {
        <div class="tarjeta tarjeta-cuerpo">
          <p class="ey">Ingreso único</p>
          <h1 class="mt-1 text-[20px] font-semibold">Conectando con {{ app() }}</h1>
          <ol class="mt-4 space-y-3">
            @for (p of pasos; track p; let i = $index) {
              <li class="flex items-center gap-3 text-[13.5px]" [class.text-tenue]="i > paso()">
                @if (i < paso()) {
                  <span class="inline-flex size-6 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"><app-icono n="check" [tam]="14" /></span>
                } @else if (i === paso()) {
                  <span class="inline-flex size-6 items-center justify-center text-marca-600"><app-cargando [tam]="16" /></span>
                } @else {
                  <span class="inline-flex size-6 items-center justify-center rounded-full border border-linea"></span>
                }
                {{ p }}
              </li>
            }
          </ol>
        </div>
      }
    </app-marco-auth>
  `,
})
export class Autorizar implements OnInit {
  private readonly idp = inject(Idp);
  private readonly router = inject(Router);
  protected readonly pasos = ['Verificando el aplicativo y su dirección de retorno', 'Comprobando el desafío PKCE (S256)', 'Buscando tu sesión abierta', 'Emitiendo el código de autorización'];
  protected readonly paso = signal(0);
  protected readonly error = signal<{ titulo: string; mensaje: string; codigo: string } | null>(null);
  protected readonly app = signal('el aplicativo');

  async ngOnInit(): Promise<void> {
    const q = Object.fromEntries(new URLSearchParams(location.search).entries());
    this.app.set(this.idp.cliente(q['client_id'] ?? '')?.nombre ?? 'el aplicativo');
    for (let i = 0; i < 3; i++) {
      await esperar(280);
      this.paso.set(i + 1);
    }
    const r = await this.idp.autorizar(q);
    if (r.tipo === 'error') {
      this.error.set(r);
      return;
    }
    if (r.tipo === 'ingreso') {
      await this.router.navigate(['/sso/ingreso'], { queryParams: { continuar: `/sso/authorize${location.search}`, motivo: r.motivo }, replaceUrl: true });
      return;
    }
    const recien = pestana.leer<boolean>('recien-ingreso', false);
    pestana.borrar('recien-ingreso');
    if (q['state']) pestana.guardar(`nota:${q['state']}`, { sesionPrevia: !recien });
    await esperar(250);
    this.paso.set(4);
    await this.router.navigateByUrl(r.url, { replaceUrl: true });
  }
}

// =====================================================================
// Endpoint de cierre de sesión del idp (end_session): lleva a la confirmación
// dentro del portal, o vuelve al aplicativo si ya no hay sesión.
// =====================================================================
@Component({
  selector: 'app-salir',
  imports: [Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="flex min-h-dvh items-center justify-center text-tenue"><app-cargando>Un momento…</app-cargando></div>`,
})
export class Salir implements OnInit {
  private readonly idp = inject(Idp);
  private readonly router = inject(Router);
  readonly post_logout_redirect_uri = input<string>();
  readonly client_id = input<string>();

  ngOnInit(): void {
    const q = { client_id: this.client_id(), post_logout_redirect_uri: this.post_logout_redirect_uri() };
    if (this.idp.sesionActual()) {
      void this.router.navigate(['/salir'], { queryParams: q, replaceUrl: true });
      return;
    }
    const c = q.client_id ? this.idp.cliente(q.client_id) : undefined;
    const uri = q.post_logout_redirect_uri;
    void this.router.navigateByUrl(c && uri && c.urisSalida.includes(uri) ? uri : '/sso/ingreso', { replaceUrl: true });
  }
}

// =====================================================================
// Elegir con qué perfil trabajar (cuando la persona tiene varios)
// =====================================================================
@Component({
  selector: 'app-elegir-perfil',
  imports: [MarcoAuth, SelectorPerfil, Avatar, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-marco-auth [ancho]="true">
      @if (persona(); as p) {
        <div class="animar-aparecer">
          <div class="flex items-center gap-3">
            <app-avatar [nombre]="p.nombre" [foto]="p.foto" [tam]="44" />
            <div class="min-w-0"><p class="text-[13px] text-tenue">Hola,</p><p class="truncate text-[16px] font-semibold">{{ p.nombre }}</p></div>
          </div>
          <h1 class="mt-5 text-[24px] leading-tight font-semibold tracking-tight">¿Con qué perfil vas a trabajar?</h1>
          <app-selector-perfil class="mt-5 block" [opciones]="opciones()" [actual]="actual()" [ocupado]="ocupado()" (elegido)="elegir($event)" />
          <button type="button" class="btn-fantasma btn-sm mt-5 text-tenue" [disabled]="!!ocupado()" (click)="otraCuenta()"><app-icono n="salir" [tam]="15" /> Usar otra cuenta</button>
        </div>
      }
    </app-marco-auth>
  `,
})
export class ElegirPerfil implements OnInit {
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly vig = inject(Vigilante);
  private readonly ui = inject(Interfaz);
  private readonly router = inject(Router);
  readonly continuar = input<string>();
  protected readonly persona = this.idp.personaActual;
  protected readonly ocupado = signal<string | null>(null);
  protected readonly opciones = computed(() => {
    const p = this.persona();
    return p ? this.seg.opciones(p.sub, 'consola') : [];
  });
  protected readonly actual = computed(() => {
    const p = this.persona();
    return p ? this.seg.eleccion(p.sub, 'consola') : undefined;
  });

  ngOnInit(): void {
    if (this.opciones().length < 2) void this.router.navigateByUrl(this.destino(), { replaceUrl: true });
  }

  private destino(): string {
    const c = this.continuar();
    return c && c.startsWith('/') && !c.startsWith('//') && !c.startsWith('/perfil') ? c : '/inicio';
  }

  protected async elegir(clave: string): Promise<void> {
    this.ocupado.set(clave);
    await esperar(650);
    const op = this.vig.elegirPerfil('consola', clave);
    await this.router.navigateByUrl(this.destino(), { replaceUrl: true });
    this.ocupado.set(null);
    if (op) this.ui.avisar(`Trabajas como ${op.nombre}`, 'ok');
  }

  protected async otraCuenta(): Promise<void> {
    await this.vig.cerrarTodo();
  }
}

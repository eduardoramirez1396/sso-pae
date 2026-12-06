import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { JsonPipe } from '@angular/common';
import { OpcionSelector, Selector } from '../../ui/selector';
import { Icono } from '../../ui/icono';
import { Avatar, Cargando, Encabezado, LineaTiempo, esperar } from '../../ui/comunes';
import { Tabla, Columna } from '../../ui/tabla';
import { describirAmr, Idp } from '../../nucleo/idp';
import { SegApi } from '../../nucleo/seg-api';
import { Vigilante } from '../../nucleo/vigilante';
import { Autenticador, Bitacora, Buzon } from '../../nucleo/externos';
import { Acciones } from '../../nucleo/acciones';
import { Interfaz, ItemMenu } from '../../nucleo/ui-estado';
import { duracion, fechaHora, hace, Reloj } from '../../nucleo/reloj';
import { nombreTipo, EMISOR } from '../../nucleo/semilla';
import { GiroPae } from '../../ui/carga';
import { decodificarJwt, manipularJwt, verificarFirmaJwt } from '../../nucleo/cripto';
import { borrarTodo } from '../../nucleo/persistencia';
import { Demo } from '../../nucleo/demo';
import { OidcCliente } from '../../nucleo/oidc-cliente';
import { Sesion, TipoUsuarioId } from '../../nucleo/modelo';
import { Catalogos } from '../../nucleo/catalogos';
import { celularTexto, documentoTexto, edad, textoSexo } from '../../nucleo/persona';

const COLOR_APP: Record<string, string> = {
  violeta: 'bg-marca-50 text-marca-700 ring-marca-100',
  turquesa: 'bg-teal-50 text-teal-700 ring-teal-100',
  ambar: 'bg-amber-50 text-amber-700 ring-amber-100',
  cielo: 'bg-sky-50 text-sky-700 ring-sky-100',
  rosa: 'bg-rose-50 text-rose-700 ring-rose-100',
};

// =====================================================================
// Inicio: lanzador de aplicativos
// =====================================================================
@Component({
  selector: 'app-inicio',
  imports: [RouterLink, Icono, LineaTiempo, Avatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (idp.personaActual(); as p) {
      <section class="animar-aparecer relative overflow-hidden rounded-2xl border border-marca-100 bg-gradient-to-br from-marca-50 via-white to-sky-50 p-5 sm:p-6">
        <span class="pointer-events-none absolute -top-16 -right-10 size-48 rounded-full bg-marca-100/60" aria-hidden="true"></span>
        <span class="pointer-events-none absolute -bottom-20 right-24 size-40 rounded-full bg-sky-100/60" aria-hidden="true"></span>
        <div class="relative flex items-center gap-4">
          <app-avatar [nombre]="p.nombre" [foto]="p.foto" [tam]="54" />
          <div class="min-w-0">
            <p class="text-[13px] font-medium text-marca-700">{{ saludo() }}</p>
            <h1 class="text-[22px] leading-tight font-semibold tracking-tight sm:text-[26px]">{{ p.nombre }}</h1>
            <p class="mt-0.5 text-[13px] text-tinta-2">@if (p.cargo) { {{ p.cargo }} · }{{ p.unidad }}</p>
          </div>
        </div>
        <div class="relative mt-4 flex flex-wrap gap-1.5">
          <span class="i-marca">{{ tipo(p.tipo) }}</span>
          @if (idp.sesionActual(); as s) {
            <span class="i-ok">{{ amr(s) }}</span>
          }
          <span class="i-info">Sesión: {{ dur(vig.restante()?.ms ?? 0) }}</span>
        </div>
      </section>

      @if (porAprobar() > 0) {
        <a routerLink="/admin/identidades" [queryParams]="{ filtro: 'pendiente' }" class="aviso-info mt-4 hover:bg-sky-100/70"><app-icono n="usuario-check" /><span><b>{{ porAprobar() }} {{ porAprobar() === 1 ? 'alta espera' : 'altas esperan' }} tu aprobación.</b> Las pidieron responsables de accesos.</span><app-icono n="chevron-der" class="ml-auto" /></a>
      }

      <section class="mt-6" aria-labelledby="apps-t">
        <div class="mb-3 flex items-end justify-between"><h2 id="apps-t" class="seccion-titulo">Tus aplicativos</h2><span class="text-[12.5px] text-tenue">Entras sin volver a escribir tu contraseña</span></div>
        <div class="escalonar grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          @for (a of apps(); track a.id) {
            @if (a.ejecutable) {
              <a [routerLink]="['/app', a.id]" [queryParams]="{ entrar: 1 }" class="group tarjeta tarjeta-cuerpo flex gap-3 transition-colors hover:border-marca-300">
                <span class="inline-flex size-11 shrink-0 items-center justify-center rounded-xl ring-1" [class]="a.color"><app-icono [n]="a.icono" [tam]="20" /></span>
                <span class="min-w-0 flex-1">
                  <b class="flex items-center gap-1.5">{{ a.nombre }}<app-icono n="flecha-der" [tam]="14" class="text-tenue transition-transform group-hover:translate-x-0.5" /></b>
                  <span class="block text-[12.5px] text-tinta-2">{{ a.descripcion }}</span>
                  <span class="mt-2 flex flex-wrap gap-1">@for (pf of a.perfiles; track pf) {<span class="i-neutra !text-[11px]">{{ pf }}</span>}</span>
                </span>
              </a>
            } @else {
              <div class="tarjeta tarjeta-cuerpo flex gap-3 bg-slate-50/60">
                <span class="inline-flex size-11 shrink-0 items-center justify-center rounded-xl ring-1" [class]="a.color"><app-icono n="movil" [tam]="20" /></span>
                <span class="min-w-0 flex-1"><b>{{ a.nombre }}</b><span class="block text-[12.5px] text-tinta-2">Se usa desde la app del teléfono, con el mismo ingreso.</span>
                  <span class="mt-2 flex flex-wrap gap-1">@for (pf of a.perfiles; track pf) {<span class="i-neutra !text-[11px]">{{ pf }}</span>}</span></span>
              </div>
            }
          }
          @if (vig.contexto().permisos.has('consola')) {
            <a routerLink="/admin" class="group tarjeta tarjeta-cuerpo flex gap-3 border-dashed transition-colors hover:border-marca-300">
              <span class="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-marca-700 ring-1 ring-marca-200"><app-icono n="escudo" [tam]="20" /></span>
              <span class="min-w-0 flex-1"><b class="flex items-center gap-1.5">Consola de seguridad<app-icono n="flecha-der" [tam]="14" class="text-tenue transition-transform group-hover:translate-x-0.5" /></b><span class="block text-[12.5px] text-tinta-2">{{ vig.contexto().rolNombre }}</span></span>
            </a>
          }
          @if (!apps().length && !vig.contexto().permisos.has('consola')) {
            <p class="tarjeta tarjeta-cuerpo text-tinta-2">Todavía no tienes accesos asignados. Pídelos a tu jefatura.</p>
          }
        </div>
      </section>

      <div class="mt-6 grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        @if (idp.sesionActual(); as s) {
          <section class="tarjeta tarjeta-cuerpo" aria-labelledby="ses-t">
            <h2 id="ses-t" class="seccion-titulo flex items-center gap-2"><app-icono n="escudo-check" class="text-emerald-600" /> Tu sesión</h2>
            <dl class="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13.5px]">
              <dt class="text-tenue">Ingresaste con</dt><dd>{{ amr(s) }}</dd>
              <dt class="text-tenue">Desde</dt><dd>{{ s.dispositivo }} · {{ s.ip }}</dd>
              <dt class="text-tenue">Política</dt><dd>{{ tipo(p.tipo) }}</dd>
              <dt class="text-tenue">Se cierra en</dt><dd class="num">{{ dur(vig.restante()?.ms ?? 0) }} {{ vig.restante()?.motivo === 'inactividad' ? 'sin actividad' : '' }}</dd>
            </dl>
            <div class="mt-4 flex flex-wrap gap-2">
              <a routerLink="/credencial" class="btn btn-sm"><app-icono n="credencial" [tam]="15" /> Ver mi pase</a>
              <button type="button" class="btn-peligro-suave btn-sm" (click)="pedirSalida()"><app-icono n="salir" [tam]="15" /> Cerrar sesión en todo</button>
            </div>
          </section>
        }
        <section class="tarjeta tarjeta-cuerpo" aria-labelledby="act-t">
          <div class="mb-3 flex items-center justify-between"><h2 id="act-t" class="seccion-titulo">Tu actividad reciente</h2><a routerLink="/cuenta" fragment="historial" class="enlace text-[12.5px]">Ver todo</a></div>
          <app-linea-tiempo [eventos]="actividad()" [max]="4" />
        </section>
      </div>
    }
  `,
})
export class Inicio implements OnInit {
  protected readonly idp = inject(Idp);
  protected readonly vig = inject(Vigilante);
  private readonly seg = inject(SegApi);
  private readonly bitacora = inject(Bitacora);
  private readonly ui = inject(Interfaz);

  protected readonly apps = computed(() => {
    const p = this.idp.personaActual();
    if (!p) return [];
    return this.seg
      .appsDe(p.sub)
      .filter((a) => a.app !== 'consola')
      .map((a) => {
        const c = this.idp.cliente(a.app);
        return { id: a.app, nombre: c?.nombre ?? a.app, descripcion: c?.descripcion ?? '', ejecutable: !!c?.ejecutable && c.estado === 'activo', color: COLOR_APP[c?.color ?? 'violeta'], icono: c?.tipo === 'movil' ? 'movil' : 'capas', perfiles: a.perfiles.map((x) => x.nombre) };
      });
  });
  protected readonly actividad = computed(() => this.bitacora.deSujeto(this.idp.personaActual()?.sub ?? ''));
  protected readonly porAprobar = computed(() => {
    const p = this.idp.personaActual();
    if (!p || !this.vig.contexto().permisos.has('identidades.aprobar')) return 0;
    return this.idp.identidades().filter((i) => i.estado === 'pendiente').length;
  });
  protected readonly saludo = computed(() => {
    const h = new Date().getHours();
    return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  });

  ngOnInit(): void {
    this.ui.fijar('Inicio', [{ t: 'Inicio' }]);
  }
  protected pedirSalida(): void {
    window.scrollTo({ top: 0 });
    this.ui.confirmarSalida();
  }
  protected amr(s: Sesion): string {
    return describirAmr(s.amr);
  }
  protected tipo(t: Parameters<typeof nombreTipo>[0]): string {
    return nombreTipo(t);
  }
  protected dur(ms: number): string {
    return duracion(ms);
  }
}

// =====================================================================
// Mi credencial (visor de JWT)
// =====================================================================
const EXPLICA: Record<string, string> = {
  iss: 'Quién la emitió: el idp del SGI-PAE.',
  sub: 'Tu identificador opaco. No es tu DNI ni tu usuario.',
  aud: 'Para quién es. El seg-api rechaza credenciales de otra audiencia.',
  exp: 'Cuándo vence. Coincide con el máximo de tu sesión.',
  iat: 'Cuándo se emitió.',
  auth_time: 'Cuándo te autenticaste.',
  amr: 'Cómo te autenticaste: pwd = contraseña, otp = segundo factor.',
  tipo_usuario: 'Tu tipo de usuario: decide tu política de ingreso.',
  name: 'Tu nombre para mostrar.',
  sid: 'La sesión del ingreso único. Si se cierra, la credencial deja de valer.',
  nonce: 'Valor de un solo uso contra repetición.',
  client_id: 'El aplicativo que pidió la credencial.',
  scope: 'Lo que el aplicativo pidió: identidad básica.',
  jti: 'Identificador único de esta credencial.',
};

@Component({
  selector: 'app-credencial',
  imports: [Encabezado, Icono, Avatar, GiroPae, JsonPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Mi pase de ingreso" sub="Cuando entras a un aplicativo del PAE, el sistema le muestra este pase para decirle que eres tú. No tienes que hacer nada: funciona solo." />

    @if (!tokens()) {
      <div class="carga-centro"><app-giro-pae tam="clamp(96px, 28vw, 128px)" /><p class="carga-texto text-[13px] text-tenue">Preparando tu pase…</p></div>
    } @else {
      <div class="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <!-- El pase, como un carnet -->
        <section class="pase animar-aparecer" aria-label="Tu pase de ingreso">
          <div class="flex items-center justify-between gap-3 px-5 pt-4">
            <span class="flex items-center gap-2.5"><img src="/marca/pae.png" alt="" width="83" height="48" class="h-7 w-auto" /><span class="text-[12px] leading-tight text-tenue">Pase de ingreso<br /><b class="font-semibold text-tinta-2">SGI-PAE</b></span></span>
            @if (vigente()) {
              <span class="i-ok"><app-icono n="check" [tam]="13" /> Vigente</span>
            } @else {
              <span class="i-peligro">Vencido</span>
            }
          </div>
          <div class="flex items-center gap-3.5 px-5 pt-4 pb-1">
            <app-avatar [nombre]="nombre()" [tam]="52" />
            <div class="min-w-0">
              <p class="truncate text-[18px] font-semibold tracking-tight">{{ nombre() }}</p>
              <p class="truncate text-[13px] text-tenue">{{ tipo() }}</p>
            </div>
          </div>
          <dl class="pase-datos">
            <div><dt>Cómo entraste</dt><dd>{{ como() }}</dd></div>
            <div><dt>Entraste</dt><dd>{{ desde() }}</dd></div>
            <div><dt>Vale hasta</dt><dd>{{ hasta() }}</dd></div>
            <div><dt>Lo entregó</dt><dd>SGI-PAE · ingreso único</dd></div>
          </dl>
          <div class="mt-auto px-5 pb-4">
            <div class="flex items-baseline justify-between gap-3 text-[12px]"><span class="text-tenue">Tiempo que le queda</span><b class="font-semibold text-tinta-2">{{ restante() }}</b></div>
            <div class="pase-barra" role="progressbar" aria-label="Tiempo que le queda al pase" [attr.aria-valuenow]="porcentaje()" aria-valuemin="0" aria-valuemax="100"><span [style.width.%]="porcentaje()"></span></div>
          </div>
          <p class="flex items-center gap-2 border-t border-dashed border-linea px-5 py-3 text-[12.5px]" [class.text-marca-800]="firmaOk()" [class.text-tenue]="!firmaOk()">
            <app-icono [n]="firmaOk() ? 'escudo-check' : 'reloj'" [tam]="16" />
            {{ firmaOk() === null ? 'Comprobando la firma…' : firmaOk() ? 'Firmado digitalmente por el SGI-PAE. Nadie lo puede cambiar sin que se note.' : 'La firma no es válida.' }}
          </p>
        </section>

        <!-- Qué significa, en palabras simples -->
        <section class="tarjeta tarjeta-cuerpo animar-aparecer">
          <h2 class="seccion-titulo">Lo que el sistema comprobó</h2>
          <ul class="mt-3 space-y-2.5 text-[13.5px]">
            @for (r of simples(); track r.t) {
              <li class="flex items-start gap-2.5"><span class="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full" [class]="r.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-tenue'"><app-icono [n]="r.ok ? 'check' : 'reloj'" [tam]="13" /></span><span><b class="font-medium">{{ r.t }}</b><span class="block text-[12.5px] text-tenue">{{ r.d }}</span></span></li>
            }
          </ul>
          <h2 class="seccion-titulo mt-5">¿Para qué sirve?</h2>
          <ul class="mt-2 space-y-1.5 text-[13px] text-tinta-2">
            <li class="flex gap-2"><app-icono n="llave" [tam]="15" class="mt-0.5 shrink-0 text-marca-600" />Por este pase entras a todos los aplicativos con una sola contraseña.</li>
            <li class="flex gap-2"><app-icono n="escudo" [tam]="15" class="mt-0.5 shrink-0 text-marca-600" />Lo que puedes hacer en cada aplicativo lo deciden tus accesos, no el pase.</li>
            <li class="flex gap-2"><app-icono n="salir" [tam]="15" class="mt-0.5 shrink-0 text-marca-600" />Si cierras tu sesión, el pase deja de valer en todos lados.</li>
          </ul>
        </section>
      </div>

      <details class="tarjeta mt-4 group" (toggle)="tecnico.set($any($event.target).open)">
        <summary class="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5">
          <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-tinta-2"><app-icono n="documento" [tam]="17" /></span>
          <span class="min-w-0 flex-1"><b class="block text-[14px] font-medium">Ver el detalle técnico</b><span class="block text-[12.5px] text-tenue">Para soporte e informáticos: el JWT, su firma y una prueba con un pase alterado.</span></span>
          <app-icono n="chevron-abajo" [tam]="16" class="text-tenue transition-transform duration-300 group-open:rotate-180" />
        </summary>
        @if (tecnico()) {
      <div class="grid gap-4 border-t border-linea p-4 xl:grid-cols-[1.3fr_1fr]">
        <section class="tarjeta" aria-labelledby="claims-t">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-linea px-4 py-3">
            <h2 id="claims-t" class="seccion-titulo">Contenido (id_token)</h2>
            <div class="flex gap-1 rounded-lg bg-slate-100 p-0.5 text-[12.5px]" role="tablist">
              <button type="button" role="tab" class="rounded-md px-2.5 py-1" [class.bg-white]="vista() === 'claims'" [attr.aria-selected]="vista() === 'claims'" (click)="vista.set('claims')">Explicado</button>
              <button type="button" role="tab" class="rounded-md px-2.5 py-1" [class.bg-white]="vista() === 'jwt'" [attr.aria-selected]="vista() === 'jwt'" (click)="vista.set('jwt')">JWT</button>
            </div>
          </div>
          @if (vista() === 'claims') {
            <dl class="divide-y divide-linea">
              @for (c of claims(); track c.k) {
                <div class="grid gap-1 px-4 py-2.5 sm:grid-cols-[130px_1fr]">
                  <dt class="mono text-[12.5px] font-semibold text-marca-700">{{ c.k }}</dt>
                  <dd class="min-w-0"><span class="mono block text-[12.5px] break-all">{{ c.v }}</span><span class="text-[12px] text-tenue">{{ c.e }}</span></dd>
                </div>
              }
            </dl>
          } @else {
            <div class="p-4">
              <p class="mono text-[12px] leading-relaxed break-all"><span class="text-rose-600">{{ partes()[0] }}</span>.<span class="text-marca-700">{{ partes()[1] }}</span>.<span class="text-teal-700">{{ partes()[2] }}</span></p>
              <p class="mt-3 text-[12px] text-tenue">Cabecera: <code class="mono">{{ cabecera() | json }}</code></p>
            </div>
          }
        </section>

        <div class="space-y-4">
          <section class="tarjeta tarjeta-cuerpo" aria-labelledby="ver-t">
            <h2 id="ver-t" class="seccion-titulo">Comprobaciones</h2>
            <ul class="mt-3 space-y-2 text-[13.5px]">
              @for (r of revisiones(); track r.t) {
                <li class="flex items-start gap-2"><span class="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full" [class]="r.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'"><app-icono [n]="r.ok ? 'check' : 'x'" [tam]="13" /></span><span>{{ r.t }}</span></li>
              }
            </ul>
            <div class="mt-4 flex flex-wrap gap-2">
              <button type="button" class="btn btn-sm" (click)="consultar()" [disabled]="ocupado()"><app-icono n="servidor" [tam]="15" /> Pedir mis permisos</button>
              <button type="button" class="btn-aviso btn-sm" (click)="manipular()" [disabled]="ocupado()"><app-icono n="alerta" [tam]="15" /> Probar un pase alterado</button>
            </div>
          </section>

          @if (respuesta(); as r) {
            <section class="tarjeta animar-aparecer" aria-live="polite">
              <div class="flex items-center justify-between border-b border-linea px-4 py-2.5">
                <span class="mono text-[12.5px]">{{ r.peticion }}</span>
                <span [class]="r.status === 200 ? 'i-ok' : 'i-peligro'">{{ r.status }}</span>
              </div>
              @if (r.nota) {
                <p class="px-4 pt-3 text-[12.5px] text-tinta-2">{{ r.nota }}</p>
              }
              <pre class="mono max-h-72 overflow-auto p-4 text-[12px] leading-relaxed">{{ r.cuerpo | json }}</pre>
            </section>
          }

          <details class="tarjeta">
            <summary class="cursor-pointer px-4 py-3 text-[13.5px] font-medium">Claves públicas (JWKS) · {{ jwks().keys.length }}</summary>
            <pre class="mono max-h-60 overflow-auto border-t border-linea p-4 text-[11.5px]">{{ jwks() | json }}</pre>
          </details>
        </div>
      </div>
        }
      </details>
    }
  `,
})
export class Credencial implements OnInit {
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly ui = inject(Interfaz);
  protected readonly tokens = signal<{ id_token: string; access_token: string } | null>(null);
  protected readonly vista = signal<'claims' | 'jwt'>('claims');
  protected readonly firmaOk = signal<boolean | null>(null);
  protected readonly ocupado = signal(false);
  protected readonly respuesta = signal<{ peticion: string; status: number; cuerpo: unknown; nota?: string } | null>(null);
  protected readonly jwks = computed(() => this.idp.jwks());
  protected readonly tecnico = signal(false);

  private readonly dec = computed(() => (this.tokens() ? decodificarJwt(this.tokens()!.id_token) : null));
  protected readonly partes = computed(() => this.tokens()?.id_token.split('.') ?? ['', '', '']);
  protected readonly cabecera = computed(() => this.dec()?.cabecera ?? {});
  protected readonly claims = computed(() =>
    Object.entries(this.dec()?.carga ?? {}).map(([k, v]) => ({
      k,
      v: ['exp', 'iat', 'auth_time'].includes(k) ? `${v} · ${fechaHora(Number(v) * 1000)}` : Array.isArray(v) ? v.join(', ') : String(v),
      e: EXPLICA[k] ?? '',
    })),
  );
  private readonly carga = computed(() => this.dec()?.carga ?? {});
  protected readonly nombre = computed(() => String(this.carga()['name'] ?? this.idp.personaActual()?.nombre ?? ''));
  protected readonly tipo = computed(() => nombreTipo(String(this.carga()['tipo_usuario'] ?? '') as TipoUsuarioId));
  protected readonly como = computed(() => {
    const amr = this.carga()['amr'];
    return Array.isArray(amr) ? describirAmr(amr as string[]).replace(/^c/, 'C') : '—';
  });
  protected readonly desde = computed(() => (this.carga()['auth_time'] ? fechaHora(Number(this.carga()['auth_time']) * 1000) : '—'));
  protected readonly hasta = computed(() => (this.carga()['exp'] ? `${fechaHora(Number(this.carga()['exp']) * 1000)} (o antes, si cierras sesión)` : '—'));
  protected readonly vigente = computed(() => Number(this.carga()['exp'] ?? 0) * 1000 > Date.now());
  protected readonly restante = computed(() => {
    const ms = Number(this.carga()['exp'] ?? 0) * 1000 - Date.now();
    return ms > 0 ? duracion(ms) : 'Ya venció';
  });
  protected readonly porcentaje = computed(() => {
    const exp = Number(this.carga()['exp'] ?? 0) * 1000;
    const ini = Number(this.carga()['auth_time'] ?? 0) * 1000;
    return exp > ini ? Math.max(0, Math.min(100, Math.round(((exp - Date.now()) / (exp - ini)) * 100))) : 0;
  });
  /** Las mismas comprobaciones del detalle técnico, dichas en palabras simples. */
  protected readonly simples = computed(() => {
    const c = this.carga();
    const prohibidos = ['perfiles', 'permisos', 'roles', 'documento', 'dni', 'email', 'unidad'];
    return [
      { t: 'Es auténtico', d: this.firmaOk() === null ? 'Comprobando la firma…' : this.firmaOk() ? 'Lo firmó el SGI-PAE y nadie lo cambió.' : 'La firma no coincide: no se acepta.', ok: !!this.firmaOk() },
      { t: 'Es tuyo y está vigente', d: 'Vence cuando termina tu sesión.', ok: c['iss'] === EMISOR && this.vigente() },
      { t: 'No lleva tus datos personales ni tus permisos', d: 'Ni tu DNI, ni tu correo, ni lo que puedes hacer.', ok: !prohibidos.some((p) => p in c) },
      { t: 'Dice cómo entraste', d: 'Así cada aplicativo sabe si usaste el código de seguridad.', ok: Array.isArray(c['amr']) },
    ];
  });
  protected readonly revisiones = computed(() => {
    const c = this.dec()?.carga ?? {};
    const prohibidos = ['perfiles', 'permisos', 'roles', 'documento', 'dni', 'email', 'unidad'];
    return [
      { t: this.firmaOk() === null ? 'Comprobando la firma con el JWKS…' : this.firmaOk() ? `Firma ES256 válida con la clave ${String(this.cabecera()['kid'] ?? '')}.` : 'La firma no es válida.', ok: !!this.firmaOk() },
      { t: `Emisor correcto (${EMISOR}).`, ok: c['iss'] === EMISOR },
      { t: 'Vence junto con tu sesión.', ok: Number(c['exp']) * 1000 > Date.now() - 864e5 },
      { t: 'No lleva perfiles, permisos ni documento de identidad (RQ-AUT-10).', ok: !prohibidos.some((p) => p in c) },
      { t: 'Incluye cómo te autenticaste (amr).', ok: Array.isArray(c['amr']) },
    ];
  });

  async ngOnInit(): Promise<void> {
    this.ui.fijar('Mi pase de ingreso', [{ t: 'Inicio', url: '/inicio' }, { t: 'Mi pase de ingreso' }]);
    await esperar(1600);
    const t = await this.idp.tokenPortal();
    this.tokens.set(t);
    if (t) this.firmaOk.set((await verificarFirmaJwt(t.id_token, this.idp.jwks().keys)).ok);
  }

  protected async consultar(): Promise<void> {
    const t = this.tokens();
    if (!t) return;
    this.ocupado.set(true);
    await esperar(350);
    const r = await this.seg.miContexto(t.access_token);
    this.respuesta.set({ peticion: 'GET /autorizacion/mi-contexto', status: r.status, cuerpo: r.cuerpo, nota: 'El seg-api validó tu credencial con la clave pública en caché y leyó tus perfiles en este momento.' });
    this.ocupado.set(false);
  }

  protected async manipular(): Promise<void> {
    const t = this.tokens();
    if (!t) return;
    this.ocupado.set(true);
    await esperar(350);
    const falsa = manipularJwt(t.access_token, { tipo_usuario: 'oficial_de_seguridad', perfiles: ['todo'] });
    const f = await verificarFirmaJwt(falsa, this.idp.jwks().keys);
    const r = await this.seg.miContexto(falsa);
    this.respuesta.set({ peticion: 'GET /autorizacion/mi-contexto (credencial alterada)', status: r.status, cuerpo: r.cuerpo, nota: `Se cambió el contenido sin volver a firmar. ${f.ok ? '' : `Resultado de la firma: ${f.motivo}`} El intento quedó en la bitácora.` });
    this.ocupado.set(false);
  }
}

// =====================================================================
// Mi cuenta
// =====================================================================
@Component({
  selector: 'app-cuenta',
  imports: [Encabezado, Icono, Cargando, LineaTiempo, Tabla, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (idp.personaActual(); as p) {
      <app-encabezado titulo="Mi cuenta" sub="Tus datos, tu contraseña, tus sesiones y tu historial." />
      <div class="escalonar mt-5 grid gap-4 lg:grid-cols-2">
        <section class="tarjeta tarjeta-cuerpo flex flex-col" aria-labelledby="datos-t">
          <h2 id="datos-t" class="seccion-titulo flex items-center gap-2"><app-icono n="usuario" [tam]="17" class="text-marca-600" />Tus datos personales</h2>
          <dl class="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13.5px]">
            <dt class="text-tenue">Nombre</dt><dd>{{ p.nombre }}</dd>
            <dt class="text-tenue">Documento</dt><dd class="num">{{ documento() || '—' }}</dd>
            <dt class="text-tenue">Sexo</dt><dd>{{ sexo() || '—' }}</dd>
            <dt class="text-tenue">Nacimiento</dt><dd>{{ nacimiento() || '—' }}</dd>
            <dt class="text-tenue">Celular</dt><dd class="num">{{ celular() || '—' }}</dd>
            <dt class="text-tenue">Grado académico</dt><dd>{{ grado() || '—' }}</dd>
          </dl>
          <p class="mt-auto flex items-start gap-2 pt-4 text-[12.5px] text-tenue"><app-icono n="info" [tam]="14" class="mt-0.5 shrink-0" />¿Algún dato está mal? Pide al administrador o al responsable de accesos de tu unidad que lo corrija. Así queda registrado quién lo cambió.</p>
        </section>

        <section class="tarjeta tarjeta-cuerpo flex flex-col" aria-labelledby="cuenta-t">
          <h2 id="cuenta-t" class="seccion-titulo flex items-center gap-2"><app-icono n="credencial" [tam]="17" class="text-marca-600" />Tu cuenta</h2>
          <dl class="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13.5px]">
            <dt class="text-tenue">Usuario</dt><dd class="mono">{{ p.usuario }}</dd>
            <dt class="text-tenue">Correo institucional</dt><dd class="break-all">{{ p.correo }}</dd>
            @if (p.correoPersonal) {
              <dt class="text-tenue">Correo personal</dt><dd class="break-all">{{ p.correoPersonal }}</dd>
            }
            <dt class="text-tenue">Tipo</dt><dd>{{ tipo() }}</dd>
            <dt class="text-tenue">Unidad</dt><dd>{{ p.unidad }}{{ p.cargo ? ' · ' + p.cargo : '' }}</dd>
            <dt class="text-tenue">Modalidad</dt><dd>{{ modalidad() || '—' }}</dd>
            <dt class="text-tenue">Segundo factor</dt><dd>{{ p.factor === 'app' ? 'Aplicación autenticadora' : p.factor === 'correo' ? 'Código al correo' : 'No configurado' }}</dd>
          </dl>
          <p class="mt-auto flex items-start gap-2 pt-4 text-[12.5px] text-tenue"><app-icono n="escudo" [tam]="14" class="mt-0.5 shrink-0" />{{ p.claveCambiada ? 'Cambiaste tu contraseña ' + rel(p.claveCambiada) + '.' : 'Aún no cambias tu contraseña.' }} Si perdiste tu celular con el autenticador, pide que reinicien tu doble factor.</p>
        </section>
      </div>

      <section class="tarjeta tarjeta-cuerpo mt-4" aria-labelledby="clave-t">
        <h2 id="clave-t" class="seccion-titulo">Cambiar contraseña</h2>
        @if (paso() === 'form') {
          <form class="mt-3 grid gap-4 md:grid-cols-2" (ngSubmit)="revisar()">
            <div class="space-y-3">
              <div><label class="etiqueta requerido" for="c0">Contraseña actual</label><input id="c0" name="c0" type="password" class="campo" autocomplete="current-password" [(ngModel)]="actual" /></div>
              <div><label class="etiqueta requerido" for="c1">Contraseña nueva</label><input id="c1" name="c1" type="password" class="campo" autocomplete="new-password" [(ngModel)]="nueva" (ngModelChange)="tecla.set($event)" /></div>
            </div>
            <div class="flex flex-col">
              <p class="etiqueta">Tu contraseña nueva debe cumplir:</p>
              <ul class="grid gap-1 text-[12.5px] sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
                @for (r of reglas(); track r.texto) {
                  <li class="flex items-center gap-1.5 transition-colors duration-300" [class.text-emerald-700]="r.ok" [class.text-tenue]="!r.ok"><app-icono [n]="r.ok ? 'check' : 'x'" [tam]="13" />{{ r.texto }}</li>
                }
              </ul>
              @if (error()) {
                <p class="aviso-peligro mt-3"><app-icono n="alerta" />{{ error() }}</p>
              }
              <div class="mt-auto flex justify-end pt-3">
                <button type="submit" class="btn-primario" [disabled]="!actual || reglas().some(noCumple)">Continuar</button>
              </div>
            </div>
          </form>
        } @else {
          <div class="animar-aparecer mt-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
            <p class="font-medium">¿Cambiar tu contraseña ahora?</p>
            <p class="mt-1 text-[13px] text-tinta-2">Se cerrarán tus sesiones en otros dispositivos ({{ otras() }}). Esta sesión sigue abierta. Te llegará un correo de aviso.</p>
            <div class="mt-3 flex flex-wrap gap-2">
              <button type="button" class="btn" (click)="paso.set('form')" [disabled]="ocupado()">Volver</button>
              <button type="button" class="btn-primario" (click)="cambiar()" [disabled]="ocupado()">
                @if (ocupado()) {
                  <app-cargando>Guardando…</app-cargando>
                } @else {
                  Sí, cambiar
                }
              </button>
            </div>
          </div>
        }
      </section>

      <section class="mt-6" aria-labelledby="ses-t">
        <h2 id="ses-t" class="seccion-titulo mb-3">Tus sesiones</h2>
        <app-tabla [filas]="sesiones()" [columnas]="columnas" [idFila]="idSesion" [acciones]="accionesSesion" buscador="" [porPagina]="5" ordenInicial="inicio" [descendente]="true" vacio="No tienes sesiones registradas." (accion)="alAccion($event)" />
      </section>

      <section id="historial" class="tarjeta tarjeta-cuerpo mt-6" aria-labelledby="his-t">
        <h2 id="his-t" class="seccion-titulo mb-4">Tu historial</h2>
        <app-linea-tiempo [eventos]="eventos()" [max]="6" />
      </section>
    }
  `,
})
export class Cuenta implements OnInit {
  protected readonly idp = inject(Idp);
  private readonly bitacora = inject(Bitacora);
  private readonly reloj = inject(Reloj);
  private readonly acc = inject(Acciones);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  protected actual = '';
  protected nueva = '';
  protected readonly tecla = signal('');
  protected readonly paso = signal<'form' | 'confirmar'>('form');
  protected readonly error = signal('');
  protected readonly ocupado = signal(false);

  protected readonly tipo = computed(() => nombreTipo(this.idp.personaActual()?.tipo ?? 'personal_pae'));
  private readonly cat = inject(Catalogos);
  protected readonly documento = computed(() => { const p = this.idp.personaActual(); return p ? documentoTexto(p) : ''; });
  protected readonly sexo = computed(() => { const p = this.idp.personaActual(); if (!p?.sexo) return ''; const e = edad(p.nacimiento, this.reloj.ahora()); return textoSexo(p.sexo) + (e ? ` · ${e} años` : ''); });
  protected readonly nacimiento = computed(() => { const n = this.idp.personaActual()?.nacimiento; if (!n) return ''; const [y, m, d] = n.split('-'); return `${d}/${m}/${y}`; });
  protected readonly celular = computed(() => celularTexto(this.idp.personaActual()?.celular));
  protected readonly grado = computed(() => this.cat.nombre('grado', this.idp.personaActual()?.grado));
  protected readonly modalidad = computed(() => this.cat.nombre('modalidad', this.idp.personaActual()?.modalidad));
  protected readonly noCumple = (r: { ok: boolean }) => !r.ok;
  protected readonly reglas = computed(() => this.idp.reglasClave(this.tecla(), this.idp.personaActual() ?? undefined));
  protected readonly sesiones = computed(() => this.idp.sesionesDe(this.idp.personaActual()?.sub ?? ''));
  protected readonly otras = computed(() => this.sesiones().filter((s) => s.estado === 'activa' && s.sid !== this.idp.sid()).length);
  protected readonly eventos = computed(() => this.bitacora.deSujeto(this.idp.personaActual()?.sub ?? ''));

  protected readonly idSesion = (s: Sesion) => s.sid;
  protected readonly columnas: Columna<Sesion>[] = [
    { id: 'dispositivo', titulo: 'Dispositivo', valor: (s) => s.dispositivo + (s.sid === this.idp.sid() ? ' (esta)' : ''), sub: (s) => s.ip, movil: true },
    { id: 'estado', titulo: 'Estado', valor: (s) => ({ activa: 'Abierta', cerrada: 'Cerrada', anulada: 'Anulada', vencida: 'Vencida' })[s.estado], tono: (s) => (s.estado === 'activa' ? 'ok' : s.estado === 'anulada' ? 'peligro' : 'neutra'), movil: true },
    { id: 'inicio', titulo: 'Inicio', valor: (s) => fechaHora(s.inicio), orden: (s) => s.inicio, movil: true },
    { id: 'amr', titulo: 'Cómo ingresó', valor: (s) => describirAmr(s.amr) },
    { id: 'apps', titulo: 'Aplicativos', valor: (s) => s.clientes.map((c) => this.idp.cliente(c)?.nombre ?? c).join(', ') || '—' },
    { id: 'fin', titulo: 'Motivo de cierre', valor: (s) => s.motivoFin ?? '—' },
  ];
  protected readonly accionesSesion = (s: Sesion): ItemMenu[] => [
    { id: 'cerrar', etiqueta: s.sid === this.idp.sid() ? 'Cerrar sesión en todo' : 'Cerrar esta sesión', icono: 'salir', tono: 'peligro', deshabilitado: s.estado !== 'activa' },
  ];

  ngOnInit(): void {
    this.ui.fijar('Mi cuenta', [{ t: 'Inicio', url: '/inicio' }, { t: 'Mi cuenta' }]);
  }
  protected rel(t: number): string {
    return hace(t, this.reloj.ahoraSig());
  }
  protected alAccion(e: { id: string; fila: Sesion }): void {
    if (e.fila.sid === this.idp.sid()) {
      window.scrollTo({ top: 0 });
      this.ui.confirmarSalida();
    }
    else void this.router.navigateByUrl(this.acc.url('cerrar-mi-sesion', e.fila.sid, 'cuenta'));
  }
  protected revisar(): void {
    this.error.set('');
    if (!this.actual || !this.nueva) return this.error.set('Completa los dos campos.');
    if (this.reglas().some((r) => !r.ok)) return this.error.set('La contraseña nueva no cumple las reglas.');
    this.paso.set('confirmar');
  }
  protected async cambiar(): Promise<void> {
    this.ocupado.set(true);
    await esperar(500);
    const r = await this.idp.cambiarClave(this.actual, this.nueva);
    this.ocupado.set(false);
    this.paso.set('form');
    if (!r.ok) return this.error.set(r.mensaje);
    this.actual = this.nueva = '';
    this.tecla.set('');
    this.ui.avisar(r.mensaje, 'ok');
  }
}

// =====================================================================
// Herramientas de la demo
// =====================================================================
@Component({
  selector: 'app-demo',
  imports: [RouterLink, Icono, FormsModule, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-dvh bg-fondo">
      <header class="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-linea bg-white/95 px-4 backdrop-blur">
        <a [routerLink]="idp.sesionActual() ? '/inicio' : '/sso/ingreso'" class="btn-fantasma btn-sm"><app-icono n="flecha-izq" [tam]="16" /> {{ idp.sesionActual() ? 'Volver al inicio' : 'Volver al ingreso' }}</a>
        <b class="ml-1 flex items-center gap-2"><app-icono n="matraz" class="text-marca-600" /> Herramientas de la demo</b>
      </header>
      <main class="vt-contenido space-y-4 p-3 sm:p-4 lg:px-5" data-sin-actividad>
        <section class="tarjeta tarjeta-cuerpo" aria-labelledby="guion-t">
          <h1 id="guion-t" class="seccion-titulo">Guion corto (5 minutos)</h1>
          <ol class="mt-3 grid gap-2 text-[13.5px] sm:grid-cols-2">
            @for (g of guion; track $index) {
              <li class="flex gap-2.5 rounded-lg bg-slate-50 p-3"><span class="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-marca-100 text-[12px] font-semibold text-marca-700">{{ $index + 1 }}</span><span>{{ g }}</span></li>
            }
          </ol>
        </section>

        <div class="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <section id="buzon" class="tarjeta" aria-labelledby="buzon-t">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-linea px-4 py-3">
              <h2 id="buzon-t" class="seccion-titulo flex items-center gap-2"><app-icono n="correo" /> Buzón simulado</h2>
              <app-selector class="w-full sm:w-64" [compacto]="true" [opciones]="opcionesDestinatario()" placeholder="Todos los correos" etiqueta="Filtrar por destinatario" [valor]="filtroSig()" (valorChange)="filtroSig.set($event)" />
            </div>
            <ul class="max-h-[460px] divide-y divide-linea overflow-y-auto">
              @for (c of correos(); track c.id) {
                <li class="px-4 py-3" [class.bg-marca-50/40]="!c.leido">
                  <div class="flex flex-wrap items-baseline justify-between gap-2"><b class="text-[13.5px]">{{ c.asunto }}</b><span class="text-[12px] text-tenue">{{ rel(c.t) }}</span></div>
                  <p class="text-[12px] text-tenue">Para: {{ c.para }}</p>
                  <p class="mt-1 text-[13px] whitespace-pre-line text-tinta-2">{{ c.cuerpo }}</p>
                  @if (c.enlace) {
                    <a [routerLink]="c.enlace.split('?')[0]" [queryParams]="qp(c.enlace)" class="btn-suave btn-sm mt-2" (click)="leido(c.id)"><app-icono n="externo" [tam]="14" /> Abrir el enlace</a>
                  }
                </li>
              } @empty {
                <li class="px-4 py-8 text-center text-tenue">No hay correos.</li>
              }
            </ul>
          </section>

          <div class="space-y-5">
            <section class="tarjeta tarjeta-cuerpo" aria-labelledby="app-t">
              <h2 id="app-t" class="seccion-titulo flex items-center gap-2"><app-icono n="movil" /> Aplicación autenticadora</h2>
              <ul class="mt-3 space-y-2">
                @for (c of codigos(); track c.usuario) {
                  <li class="flex items-center justify-between rounded-lg border border-linea px-3 py-2"><span class="text-[13px]">{{ c.etiqueta }}</span><b class="mono text-[18px] tracking-[0.2em] text-marca-700">{{ c.codigo }}</b></li>
                } @empty {
                  <li class="text-[13px] text-tenue">Sin cuentas registradas.</li>
                }
              </ul>
            </section>

            <section class="tarjeta tarjeta-cuerpo" aria-labelledby="reloj-t">
              <h2 id="reloj-t" class="seccion-titulo flex items-center gap-2"><app-icono n="reloj" /> Reloj simulado</h2>
              <p class="mt-1 text-[13px] text-tinta-2">Desfase: <b>{{ reloj.desfaseMin() }} min</b></p>
              <div class="mt-3 flex flex-wrap gap-2">
                <button type="button" class="btn btn-sm" (click)="reloj.adelantar(5)">+5 min</button>
                <button type="button" class="btn btn-sm" (click)="reloj.adelantar(30)">+30 min</button>
                <button type="button" class="btn btn-sm" (click)="reloj.adelantar(240)">+4 h</button>
                <button type="button" class="btn-fantasma btn-sm" (click)="reloj.reiniciar()">Volver a la hora real</button>
              </div>
            </section>

            <section class="tarjeta tarjeta-cuerpo" aria-labelledby="otros-t">
              <h2 id="otros-t" class="seccion-titulo flex items-center gap-2"><app-icono n="ajustes" /> Otros escenarios</h2>
              <label class="mt-3 flex items-start gap-3 text-[13.5px]">
                <input type="checkbox" class="mt-1 size-4 accent-marca-600" [checked]="idp.directorioCaido()" (change)="idp.fijarDirectorioCaido($any($event.target).checked)" />
                <span>Directorio institucional caído<span class="block text-[12px] text-tenue">Opcional, solo personal interno, por confirmar con la UTI (P-42).</span></span>
              </label>
              <div class="mt-4 rounded-xl border border-red-200 bg-red-50/50 p-3">
                @if (!reiniciando()) {
                  <button type="button" class="btn-peligro-suave btn-sm" (click)="reiniciando.set(true)"><app-icono n="refrescar" [tam]="15" /> Reiniciar todos los datos</button>
                } @else {
                  <p class="text-[13px]">Se borran sesiones, bitácora, buzón y cambios. ¿Seguro?</p>
                  <div class="mt-2 flex gap-2"><button type="button" class="btn btn-sm" (click)="reiniciando.set(false)">No</button><button type="button" class="btn-peligro btn-sm" (click)="reiniciar()">Sí, reiniciar</button></div>
                }
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  `,
})
export class DemoPagina {
  protected readonly idp = inject(Idp);
  protected readonly reloj = inject(Reloj);
  private readonly buzon = inject(Buzon);
  private readonly autenticador = inject(Autenticador);
  private readonly demo = inject(Demo);
  protected readonly reiniciando = signal(false);
  protected readonly codigos = signal<{ usuario: string; etiqueta: string; codigo: string }[]>([]);
  protected readonly guion = [
    'Entra como Lucía (oficial) con un clic: verás cómo lee el código del buzón y abre la sesión.',
    'En Inicio abre SGI-PAE Web: entra sin pedir contraseña y muestra los 6 pasos de OIDC con PKCE.',
    'En Mi pase de ingreso abre el detalle técnico: el JWT no lleva permisos. Prueba el pase alterado: 401.',
    'En la consola, Usuarios: ordena, pagina y usa el clic derecho sobre una fila para suspender.',
    'Sal y entra como Carmen (responsable de accesos): crea o importa usuarios; quedan por aprobar.',
    'Vuelve como Lucía: aprueba el alta. Revisa la línea de tiempo y la bitácora (sin códigos 2FA).',
    'Escribe mal la contraseña 5 veces: la cuenta se bloquea y llega un correo. Lucía la desbloquea.',
    'Adelanta el reloj +30 min: aparece el aviso de sesión y luego el cierre. Cierra sesión en todo.',
  ];
  protected readonly destinatarios = computed(() => [...new Set(this.buzon.correos().map((c) => c.para))].sort());
  protected readonly opcionesDestinatario = computed<OpcionSelector[]>(() => this.destinatarios().map((d) => ({ valor: d, etiqueta: d })));
  protected readonly correos = computed(() => this.buzon.correos().filter((c) => !this.filtroSig() || c.para === this.filtroSig()));
  protected readonly filtroSig = signal('');

  constructor() {
    const tick = async () => {
      const l = [];
      for (const c of this.autenticador.cuentas()) l.push({ usuario: c.usuario, etiqueta: c.etiqueta, codigo: await this.demo.codigoApp(c.usuario) });
      this.codigos.set(l);
    };
    void tick();
    setInterval(() => void tick(), 1000);
  }

  protected rel(t: number): string {
    return hace(t, this.reloj.ahoraSig());
  }
  protected qp(enlace: string): Record<string, string> {
    return Object.fromEntries(new URLSearchParams(enlace.split('?')[1] ?? '').entries());
  }
  protected leido(id: string): void {
    this.buzon.marcarLeido(id);
  }
  protected reiniciar(): void {
    borrarTodo();
    location.href = '/sso/ingreso';
  }
}

// =====================================================================
// Cerrar sesión en todo (confirmación dentro del portal)
// =====================================================================
@Component({
  selector: 'app-salir-portal',
  imports: [Encabezado, Icono, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Cerrar sesión" sub="Se cierra tu sesión del ingreso único y se avisa a cada aplicativo para que cierre la suya." />
    @if (idp.sesionActual(); as s) {
      <div class="mt-5 grid gap-4 md:grid-cols-2">
        <section class="tarjeta tarjeta-cuerpo">
          <div class="flex items-center gap-3">
            <span class="inline-flex size-11 items-center justify-center rounded-2xl bg-red-50 text-red-700"><app-icono n="salir" [tam]="22" /></span>
            <div><b class="block">{{ idp.personaActual()?.nombre }}</b><span class="text-[13px] text-tinta-2">{{ s.dispositivo }}</span></div>
          </div>
          <p class="mt-4 text-[12px] font-semibold tracking-wide text-tenue uppercase">También se cierra en</p>
          <ul class="mt-2 space-y-1.5">
            @for (c of s.clientes; track c) {
              <li class="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[13.5px]"><app-icono n="capas" [tam]="16" class="text-marca-600" />{{ nombre(c) }}</li>
            } @empty {
              <li class="text-[13px] text-tenue">No abriste otros aplicativos en esta sesión.</li>
            }
          </ul>
        </section>
        <section class="tarjeta tarjeta-cuerpo flex flex-col">
          <p class="seccion-titulo">Qué va a pasar</p>
          <ul class="mt-2 space-y-1.5 text-[13.5px] text-tinta-2">
            <li class="flex gap-2"><app-icono n="chevron-der" [tam]="15" class="mt-0.5 text-tenue" />Tu credencial deja de valer en el seg-api al instante.</li>
            <li class="flex gap-2"><app-icono n="chevron-der" [tam]="15" class="mt-0.5 text-tenue" />Para volver a entrar te pediremos contraseña y segundo factor.</li>
            <li class="flex gap-2"><app-icono n="chevron-der" [tam]="15" class="mt-0.5 text-tenue" />Queda registrado en la bitácora.</li>
          </ul>
          <div class="mt-auto flex flex-col-reverse gap-2 pt-5 sm:flex-row sm:justify-end">
            <button type="button" class="btn" (click)="cancelar()" [disabled]="cerrando()">Cancelar</button>
            <button type="button" class="btn-peligro" (click)="salir()" [disabled]="cerrando()">
              @if (cerrando()) {
                <app-cargando>Cerrando…</app-cargando>
              } @else {
                Sí, cerrar sesión
              }
            </button>
          </div>
        </section>
      </div>
    }
  `,
})
export class SalirPortal implements OnInit {
  protected readonly idp = inject(Idp);
  private readonly oidc = inject(OidcCliente);
  private readonly vig = inject(Vigilante);
  private readonly router = inject(Router);
  private readonly ui = inject(Interfaz);
  readonly post_logout_redirect_uri = input<string>();
  readonly client_id = input<string>();
  protected readonly cerrando = signal(false);

  ngOnInit(): void {
    this.ui.fijar('Cerrar sesión', [{ t: 'Inicio', url: '/inicio' }, { t: 'Cerrar sesión' }]);
  }
  protected nombre(c: string): string {
    return this.idp.cliente(c)?.nombre ?? c;
  }
  protected cancelar(): void {
    const c = this.client_id();
    void this.router.navigateByUrl(c && this.idp.cliente(c)?.ejecutable ? `/app/${c}` : '/inicio');
  }
  protected async salir(): Promise<void> {
    this.cerrando.set(true);
    await esperar(650);
    const r = this.idp.cerrarSesionGlobal();
    for (const c of r.clientes) this.oidc.salirLocal(c);
    this.vig.tomar();
    const c = this.client_id() ? this.idp.cliente(this.client_id()!) : undefined;
    const uri = this.post_logout_redirect_uri();
    if (c && uri && c.urisSalida.includes(uri)) {
      await this.router.navigateByUrl(uri, { replaceUrl: true });
      return;
    }
    const apps = r.clientes.map((x) => this.nombre(x));
    await this.router.navigate(['/sso/ingreso'], { queryParams: { salida: apps.length ? apps.join(', ') : '-' }, replaceUrl: true });
  }
}

// =====================================================================
// Acceso denegado
// =====================================================================
@Component({
  selector: 'app-acceso-denegado',
  imports: [RouterLink, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto mt-10 max-w-md text-center">
      <span class="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-red-50 text-red-700"><app-icono n="prohibido" [tam]="28" /></span>
      <h1 class="mt-4 text-[22px] font-semibold">No puedes entrar aquí</h1>
      <p class="mt-2 text-tinta-2">{{ motivo() === 'referencia' ? 'La dirección tiene una referencia que no es válida o que no es de esta pestaña. Por seguridad, no mostramos nada.' : 'No tienes permiso para ver esta pantalla o actuar sobre esa cuenta.' }}</p>
      <p class="mt-1 text-[12.5px] text-tenue">El intento quedó registrado en la bitácora.</p>
      <a routerLink="/inicio" class="btn-primario mt-5">Ir al inicio</a>
    </div>
  `,
})
export class AccesoDenegado implements OnInit {
  private readonly ui = inject(Interfaz);
  readonly motivo = input<string>();
  ngOnInit(): void {
    this.ui.fijar('Acceso denegado', [{ t: 'Inicio', url: '/inicio' }, { t: 'Acceso denegado' }]);
  }
}

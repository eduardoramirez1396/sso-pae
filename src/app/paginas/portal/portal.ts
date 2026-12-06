import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { OpcionSelector, Selector } from '../../ui/selector';
import { Icono } from '../../ui/icono';
import { Cargando, Encabezado, LineaTiempo, esperar } from '../../ui/comunes';
import { Tabla, Columna } from '../../ui/tabla';
import { describirAmr, Idp } from '../../nucleo/idp';
import { Vigilante } from '../../nucleo/vigilante';
import { Autenticador, Bitacora, Buzon } from '../../nucleo/externos';
import { Acciones } from '../../nucleo/acciones';
import { Interfaz, ItemMenu } from '../../nucleo/ui-estado';
import { fechaHora, hace, Reloj } from '../../nucleo/reloj';
import { nombreTipo } from '../../nucleo/semilla';
import { borrarTodo } from '../../nucleo/persistencia';
import { Demo } from '../../nucleo/demo';
import { OidcCliente } from '../../nucleo/oidc-cliente';
import { Sesion } from '../../nucleo/modelo';
import { Catalogos } from '../../nucleo/catalogos';
import { celularTexto, documentoTexto, edad, textoSexo } from '../../nucleo/persona';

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
    this.ui.fijar('Mi cuenta', [{ t: 'Sistemas', url: '/sistemas' }, { t: 'Mi cuenta' }]);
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
        <a [routerLink]="idp.sesionActual() ? '/sistemas' : '/sso/ingreso'" class="btn-fantasma btn-sm"><app-icono n="flecha-izq" [tam]="16" /> {{ idp.sesionActual() ? 'Volver a los sistemas' : 'Volver al ingreso' }}</a>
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
    'En Tus sistemas entra a SGI-PAE · Operación: no pide contraseña. En Cómo entraste están los 6 pasos de OIDC con PKCE.',
    'Vuelve a Sistemas y entra a la Consola de seguridad: si tienes varios perfiles en ella, eliges con cuál entrar.',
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
    this.ui.fijar('Cerrar sesión', [{ t: 'Sistemas', url: '/sistemas' }, { t: 'Cerrar sesión' }]);
  }
  protected nombre(c: string): string {
    return this.idp.cliente(c)?.nombre ?? c;
  }
  protected cancelar(): void {
    const c = this.client_id();
    void this.router.navigateByUrl(c && this.idp.cliente(c)?.ejecutable ? `/app/${c}` : '/sistemas');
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
      <div class="mt-5 flex flex-wrap justify-center gap-2">
        <a routerLink="/sistemas" class="btn">Volver a los sistemas</a>
        @if (vig.contexto().permisos.has('consola')) {
          <a routerLink="/admin" class="btn-primario">Ir al Resumen</a>
        }
      </div>
    </div>
  `,
})
export class AccesoDenegado implements OnInit {
  private readonly ui = inject(Interfaz);
  protected readonly vig = inject(Vigilante);
  readonly motivo = input<string>();
  ngOnInit(): void {
    this.ui.fijar('Acceso denegado', [{ t: 'Sistemas', url: '/sistemas' }, { t: 'Acceso denegado' }]);
  }
}

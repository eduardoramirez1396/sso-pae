import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono } from './icono';
import { Avatar, Cargando, esperar } from './comunes';
import { Idp } from '../nucleo/idp';
import { Vigilante } from '../nucleo/vigilante';
import { Notificaciones } from '../nucleo/externos';
import { Interfaz } from '../nucleo/ui-estado';
import { duracion, hace, Reloj } from '../nucleo/reloj';

/** Campana de la barra superior con los avisos de la persona. */
@Component({
  selector: 'app-campana',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative shrink-0', '(document:pointerdown)': 'fuera($event)', '(document:keydown.escape)': 'abierta.set(false)' },
  template: `
    <button type="button" class="boton-cabecera relative" aria-label="Notificaciones" [class.activo]="abierta()" [attr.aria-expanded]="abierta()" (click)="abierta.set(!abierta())">
      <app-icono n="campana" [tam]="19" [class.campana-viva]="sinLeer() > 0" />
      @if (sinLeer() > 0) {
        <span class="absolute -top-1 -right-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-peru px-1 text-[10px] leading-[18px] font-bold text-white ring-2 ring-white num">{{ sinLeer() }}</span>
      }
    </button>
    @if (abierta()) {
      <div class="animar-aparecer absolute right-0 z-40 mt-2 w-[min(92vw,360px)] overflow-hidden rounded-2xl border border-linea bg-white">
        <div class="flex items-center justify-between border-b border-linea px-4 py-3"><b class="text-[13.5px]">Notificaciones</b><button type="button" class="enlace text-[12.5px]" (click)="leerTodo()">Marcar como leídas</button></div>
        <ul class="max-h-80 overflow-y-auto">
          @for (n of mias(); track n.id) {
            <li class="flex gap-3 border-b border-linea px-4 py-3 last:border-0" [class.bg-marca-50]="!n.leida">
              <span class="mt-1.5 size-2 shrink-0 rounded-full" [class]="n.leida ? 'bg-slate-200' : 'bg-marca-500'"></span>
              <div class="min-w-0">
                <p class="text-[13.5px] font-medium">{{ n.titulo }}</p>
                <p class="text-[12.5px] text-tinta-2">{{ n.texto }}</p>
                <p class="mt-0.5 text-[11.5px] text-tenue">{{ rel(n.t) }}</p>
              </div>
            </li>
          } @empty {
            <li class="px-4 py-10 text-center text-tenue"><app-icono n="campana" [tam]="22" class="mx-auto mb-1.5 text-slate-300" />No tienes notificaciones.</li>
          }
        </ul>
      </div>
    }
  `,
})
export class Campana {
  private readonly idp = inject(Idp);
  private readonly notif = inject(Notificaciones);
  private readonly reloj = inject(Reloj);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly abierta = signal(false);
  protected readonly mias = computed(() => {
    const p = this.idp.personaActual();
    return p ? this.notif.de(p.sub) : [];
  });
  protected readonly sinLeer = computed(() => this.mias().filter((n) => !n.leida).length);

  protected fuera(e: Event): void {
    if (!this.el.nativeElement.contains(e.target as Node)) this.abierta.set(false);
  }
  protected leerTodo(): void {
    const p = this.idp.personaActual();
    if (p) this.notif.marcarLeidas(p.sub);
  }
  protected rel(t: number): string {
    return hace(t, this.reloj.ahoraSig());
  }
}

/** Menú de la cuenta: quién eres, tus páginas personales y Cerrar sesión con su confirmación. */
@Component({
  selector: 'app-menu-cuenta',
  imports: [RouterLink, Icono, Avatar, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative shrink-0', '(document:pointerdown)': 'fuera($event)', '(document:keydown.escape)': 'cerrar()' },
  template: `
    @if (idp.personaActual(); as p) {
      <button type="button" class="flex items-center gap-2.5 rounded-full p-1 transition-colors hover:bg-slate-50 lg:pr-3" [class.bg-slate-50]="abierto()" [attr.aria-expanded]="abierto()" aria-label="Menú de tu cuenta" (click)="alternar()">
        <span class="relative inline-flex rounded-full ring-2 ring-marca-100">
          <app-avatar [nombre]="p.nombre" [foto]="p.foto" [tam]="34" />
          <span class="absolute right-0 bottom-0 size-2.5 rounded-full bg-emerald-500 ring-2 ring-white" aria-hidden="true"></span>
        </span>
        <span class="hidden max-w-44 text-left leading-tight lg:block"><b class="block truncate text-[13px]">{{ p.nombre }}</b><small class="block truncate text-[11.5px] text-tenue">{{ rol() }}</small></span>
        <app-icono n="chevron-abajo" [tam]="15" class="text-tenue transition-transform duration-300 max-lg:hidden" [class.rotate-180]="abierto()" />
      </button>
      @if (abierto()) {
        <div class="animar-aparecer absolute right-0 z-40 mt-2 w-72 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-linea bg-white">
          @if (!confirmando()) {
            <div class="flex items-center gap-3 border-b border-linea bg-linear-to-br from-marca-50 to-acento-50 px-4 py-3.5">
              <app-avatar [nombre]="p.nombre" [foto]="p.foto" [tam]="40" />
              <div class="min-w-0"><b class="block truncate text-[13.5px]">{{ p.nombre }}</b><small class="block truncate text-tinta-2">{{ rol() }}</small><small class="block truncate text-[11.5px] text-tenue">{{ p.unidad }}</small></div>
            </div>
            <div class="p-1.5">
              <a routerLink="/cuenta" (click)="cerrar()" class="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-slate-100"><app-icono n="usuario" [tam]="16" /> Mi cuenta y sesiones</a>
              <a routerLink="/solicitudes" (click)="cerrar()" class="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-slate-100"><app-icono n="enviar" [tam]="16" /> Solicitar acceso</a>
              <button type="button" (click)="confirmando.set(true)" class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-red-700 hover:bg-red-50"><app-icono n="salir" [tam]="16" /> Cerrar sesión en todo</button>
            </div>
          } @else {
            <div class="animar-aparecer p-4" role="group" aria-labelledby="salir-t">
              <span class="inline-flex size-10 items-center justify-center rounded-xl bg-red-50 text-red-700"><app-icono n="salir" [tam]="20" /></span>
              <p id="salir-t" class="mt-2.5 font-semibold">¿Cerrar sesión en todo?</p>
              @if (abiertos().length) {
                <p class="mt-1 text-[12.5px] text-tinta-2">También en: {{ abiertos().join(', ') }}</p>
              }
              <div class="mt-3 grid grid-cols-2 gap-2">
                <button type="button" class="btn btn-sm" (click)="confirmando.set(false)" [disabled]="cerrando()">Cancelar</button>
                <button type="button" class="btn-peligro btn-sm" (click)="salir()" [disabled]="cerrando()">
                  @if (cerrando()) {
                    <app-cargando [tam]="14">Cerrando…</app-cargando>
                  } @else {
                    Sí, cerrar
                  }
                </button>
              </div>
            </div>
          }
        </div>
      }
    }
  `,
})
export class MenuCuenta {
  protected readonly idp = inject(Idp);
  private readonly vig = inject(Vigilante);
  private readonly ui = inject(Interfaz);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  /** Lo que se lee debajo del nombre. */
  readonly rol = input('');
  protected readonly abierto = signal(false);
  protected readonly confirmando = signal(false);
  protected readonly cerrando = signal(false);
  protected readonly abiertos = computed(() => (this.idp.sesionActual()?.clientes ?? []).map((c) => this.idp.cliente(c)?.nombre ?? c));

  constructor() {
    let visto = this.ui.pedirSalida();
    effect(() => {
      const n = this.ui.pedirSalida();
      if (n === visto) return;
      visto = n;
      untracked(() => {
        this.abierto.set(true);
        this.confirmando.set(true);
      });
    });
  }

  protected alternar(): void {
    this.confirmando.set(false);
    this.abierto.update((v) => !v);
  }
  protected cerrar(): void {
    if (this.cerrando()) return;
    this.confirmando.set(false);
    this.abierto.set(false);
  }
  protected fuera(e: Event): void {
    if (this.abierto() && !this.el.nativeElement.contains(e.target as Node)) this.cerrar();
  }
  protected async salir(): Promise<void> {
    this.cerrando.set(true);
    await esperar(600);
    await this.vig.cerrarTodo();
    this.cerrando.set(false);
    this.cerrar();
  }
}

/** Lo que le queda a la sesión, siempre a la vista. */
@Component({
  selector: 'app-reloj-sesion',
  host: { class: 'shrink-0 whitespace-nowrap' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (vig.restante(); as r) {
      <span class="reloj-sesion hidden sm:inline-flex" [class.por-vencer]="r.ms < 5 * 60000" [title]="r.motivo === 'inactividad' ? 'Se cierra si no hay actividad' : 'Duración máxima de la sesión'">
        <span class="punto-vivo"></span>
        <b class="num">{{ dur(r.ms) }}</b>
      </span>
    }
  `,
})
export class RelojSesion {
  protected readonly vig = inject(Vigilante);
  protected dur(ms: number): string {
    return duracion(ms);
  }
}

/** Avisos de la sesión: la franja antes de que venza y el bloqueo cuando está abierta en otra ventana. */
@Component({
  selector: 'app-avisos-sesion',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (vig.aviso(); as a) {
      <div class="animar-aparecer flex flex-wrap items-center gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-[13.5px] text-amber-900" role="alert" data-sin-actividad>
        <app-icono n="reloj" />
        <span class="flex-1">{{ a.motivo === 'inactividad' ? 'Por inactividad, tu sesión se cerrará en' : 'Tu sesión llega a su duración máxima en' }} <b class="num">{{ dur(a.ms) }}</b>.{{ a.motivo === 'maximo' ? ' Guarda tu trabajo: tendrás que volver a ingresar.' : '' }}</span>
        @if (a.motivo === 'inactividad') {
          <button type="button" class="btn btn-sm" (click)="idp.tocarActividad()">Seguir conectado</button>
        }
      </div>
    }
    @if (vig.otraVentana()) {
      <div class="fixed inset-0 z-[90] flex items-center justify-center bg-fondo/95 p-6 backdrop-blur-sm" role="alertdialog" aria-labelledby="otra-ventana-t">
        <div class="tarjeta max-w-md p-6 text-center">
          <span class="mx-auto mb-3 inline-flex size-12 items-center justify-center rounded-2xl bg-marca-50 text-marca-700"><app-icono n="monitor" [tam]="24" /></span>
          <h2 id="otra-ventana-t" class="text-[18px] font-semibold">El SGI-PAE está abierto en otra ventana</h2>
          <p class="mt-1 text-tinta-2">Por seguridad, tu política permite usar una sola ventana a la vez. Puedes seguir aquí; la otra quedará en pausa.</p>
          <button type="button" class="btn-primario mt-4" (click)="vig.tomar()">Usar en esta ventana</button>
        </div>
      </div>
    }
  `,
})
export class AvisosSesion {
  protected readonly idp = inject(Idp);
  protected readonly vig = inject(Vigilante);
  protected dur(ms: number): string {
    return duracion(ms);
  }
}

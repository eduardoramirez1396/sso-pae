import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, Injectable, input, OnInit, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Icono } from '../../ui/icono';
import { esperar } from '../../ui/comunes';
import { SelectorPerfil } from '../../ui/perfiles';
import { AvisosSesion, Campana, MenuCuenta, RelojSesion } from '../../ui/cabecera';
import { Cielo, esOscuro, Lluvia, momentoActual } from '../../ui/cielo';
import { Comedor } from '../../ui/comedor';
import { Idp, RUTA_SISTEMAS } from '../../nucleo/idp';
import { SegApi } from '../../nucleo/seg-api';
import { Vigilante } from '../../nucleo/vigilante';
import { Interfaz } from '../../nucleo/ui-estado';
import { fechaHora } from '../../nucleo/reloj';
import { nombreTipo } from '../../nucleo/semilla';
import { ClienteOidc, OpcionPerfil } from '../../nucleo/modelo';

const COLOR_SISTEMA: Record<ClienteOidc['color'], string> = {
  violeta: 'bg-marca-50 text-marca-700 ring-marca-100',
  turquesa: 'bg-teal-50 text-teal-700 ring-teal-100',
  ambar: 'bg-amber-50 text-amber-700 ring-amber-100',
  cielo: 'bg-sky-50 text-sky-700 ring-sky-100',
  rosa: 'bg-rose-50 text-rose-700 ring-rose-100',
};

interface Sistema {
  id: string;
  nombre: string;
  descripcion: string;
  icono: string;
  color: string;
  opciones: OpcionPerfil[];
  /** Nombres de perfil sin repetir: el mismo perfil puede estar en varias unidades. */
  perfiles: string[];
  /** A dónde se entra cuando ya se sabe con qué perfil. */
  entrada: string;
  /** Por qué no se puede abrir desde aquí. */
  cerrado?: string;
}

/** Los sistemas activos de la persona que ingresó, cada uno con sus perfiles. La consola de seguridad es uno más. */
@Injectable({ providedIn: 'root' })
export class MisSistemas {
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);

  readonly lista = computed<Sistema[]>(() => {
    const p = this.idp.personaActual();
    if (!p) return [];
    const lista = this.seg
      .appsDe(p.sub)
      .filter((a) => a.app !== 'consola' && this.idp.cliente(a.app)?.estado === 'activo')
      .map((a) => {
        const c = this.idp.cliente(a.app);
        return this.armar(a.app, {
          nombre: c?.nombre ?? a.app,
          descripcion: c?.descripcion ?? '',
          icono: c?.tipo === 'movil' ? 'movil' : 'capas',
          color: COLOR_SISTEMA[c?.color ?? 'violeta'],
          entrada: `/app/${a.app}?entrar=1`,
          cerrado: c?.tipo === 'movil' ? 'Se usa desde el celular' : c?.ejecutable ? undefined : 'Sin dirección configurada',
        });
      });
    const consola = this.armar('consola', { nombre: 'Consola de seguridad', descripcion: 'Usuarios, sistemas, accesos y bitácora.', icono: 'escudo', color: 'bg-acento-50 text-acento-700 ring-acento-100', entrada: '/admin' });
    return consola.opciones.length ? [...lista, consola] : lista;
  });

  private armar(id: string, datos: Omit<Sistema, 'id' | 'opciones' | 'perfiles'>): Sistema {
    const opciones = this.seg.opciones(this.idp.personaActual()?.sub ?? '', id);
    return { id, ...datos, opciones, perfiles: [...new Set(opciones.map((o) => o.nombre))] };
  }
}

/** Marco sin menú lateral para lo que va antes de entrar a un sistema. */
@Component({
  selector: 'app-marco-sistemas',
  imports: [RouterLink, Campana, MenuCuenta, RelojSesion, AvisosSesion, Cielo, Comedor, Lluvia],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #escena class="escena" [class]="momento()">
      <app-cielo [momento]="momento()" [(lluvia)]="lluvia" />
      <header class="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-linea bg-white px-3 sm:gap-2.5 sm:px-6">
        <a routerLink="/sistemas" class="flex items-center gap-2.5" aria-label="SGI-PAE, tus sistemas">
          <img src="/marca/pae.png" alt="PAE · Programa de Alimentación Escolar" width="83" height="48" class="h-8 w-auto sm:h-9" />
          <span class="border-l border-linea pl-2.5 leading-tight whitespace-nowrap"><b class="block text-[14.5px]">SGI-PAE</b><small class="block text-[11.5px] text-tenue">Ingreso único</small></span>
        </a>
        <span class="ml-auto"></span>
        <app-reloj-sesion />
        <app-campana />
        <span class="hidden h-7 w-px bg-linea md:block" aria-hidden="true"></span>
        <app-menu-cuenta [rol]="tipo()" />
      </header>
      <app-avisos-sesion />
      <main class="vt-contenido sobre-escena relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-4 pt-24 pb-8 sm:px-6 sm:pt-10 sm:pb-10"><ng-content /></main>
      <app-comedor [luces]="oscuro()" [lluvia]="lluvia()" />
      @if (lluvia()) {
        <app-lluvia animate.leave="se-va" />
      }
      <footer class="escena-pie">Sistema de Gestión Integral del PAE · Prototipo con datos ficticios</footer>
    </div>
  `,
})
export class MarcoSistemas {
  private readonly idp = inject(Idp);
  protected readonly momento = momentoActual();
  protected readonly oscuro = computed(() => esOscuro(this.momento()));
  protected readonly lluvia = signal(false);
  private readonly escena = viewChild.required<ElementRef<HTMLElement>>('escena');

  constructor() {
    // Con el mouse, el cielo y los cerros se mueven apenas: da sensación de profundidad. Va fuera de Angular porque solo toca dos variables de estilo.
    const salir = inject(DestroyRef);
    afterNextRender(() => {
      if (!matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
      const e = this.escena().nativeElement;
      const mover = (ev: PointerEvent) => {
        e.style.setProperty('--mx', (ev.clientX / innerWidth - 0.5).toFixed(3));
        e.style.setProperty('--my', (ev.clientY / innerHeight - 0.5).toFixed(3));
      };
      e.addEventListener('pointermove', mover, { passive: true });
      salir.onDestroy(() => e.removeEventListener('pointermove', mover));
    });
  }

  protected readonly tipo = computed(() => {
    const p = this.idp.personaActual();
    return p ? nombreTipo(p.tipo) : '';
  });
}

// =====================================================================
// Tus sistemas: la primera pantalla después de ingresar
// =====================================================================
@Component({
  selector: 'app-sistemas',
  imports: [MarcoSistemas, RouterLink, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-marco-sistemas>
      @if (idp.personaActual(); as p) {
        <h1 class="animar-aparecer sobre-cielo text-center text-[26px] leading-tight font-semibold tracking-tight sm:text-[32px]">Hola, {{ p.nombres || p.nombre }}</h1>
        <p class="sobre-cielo-2 mt-1 text-center text-[15px]">Elige el sistema al que quieres entrar.</p>

        <ul class="sistemas escalonar" [style.--columnas]="columnas()" role="list" aria-label="Tus sistemas">
          @for (s of mis.lista(); track s.id) {
            <li>
              @if (s.cerrado) {
                <div class="tarjeta-sistema cerrado">
                  <span class="inline-flex size-12 items-center justify-center rounded-2xl ring-1" [class]="s.color"><app-icono [n]="s.icono" [tam]="23" /></span>
                  <h2 class="mt-4 text-[16px] leading-snug font-semibold">{{ s.nombre }}</h2>
                  <p class="mt-1 text-[13px] leading-snug text-tinta-2">{{ s.descripcion }}</p>
                  <p class="mt-3 flex flex-wrap gap-1">@for (n of s.perfiles; track n) {<span class="i-neutra !text-[11px]">{{ n }}</span>}</p>
                  <p class="pie text-tenue">{{ s.cerrado }}</p>
                </div>
              } @else {
                <a class="tarjeta-sistema group" [routerLink]="enlace(s.id, s.entrada, s.opciones.length)">
                  <span class="inline-flex size-12 items-center justify-center rounded-2xl ring-1 transition-transform duration-300 group-hover:scale-105" [class]="s.color"><app-icono [n]="s.icono" [tam]="23" /></span>
                  <h2 class="mt-4 text-[16px] leading-snug font-semibold">{{ s.nombre }}</h2>
                  <p class="mt-1 text-[13px] leading-snug text-tinta-2">{{ s.descripcion }}</p>
                  <p class="mt-3 flex flex-wrap gap-1">@for (n of s.perfiles; track n) {<span class="i-neutra !text-[11px]">{{ n }}</span>}</p>
                  <p class="pie text-marca-700">Entrar <app-icono n="flecha-der" [tam]="16" class="transition-transform duration-300 group-hover:translate-x-1" /></p>
                </a>
              }
            </li>
          } @empty {
            <li class="tarjeta tarjeta-cuerpo !w-full max-w-md text-center">
              <p class="font-medium">No tienes sistemas activos</p>
              <p class="mt-1 text-[13.5px] text-tinta-2">Pide el acceso que necesitas. Cuando lo aprueben, el sistema aparecerá aquí.</p>
              <a routerLink="/solicitudes" class="btn-primario mt-4"><app-icono n="enviar" [tam]="16" /> Solicitar acceso</a>
            </li>
          }
        </ul>

        @if (mis.lista().length) {
          <p class="sobre-cielo-2 mt-6 text-center text-[13.5px]">¿Te falta un sistema o un perfil? <a routerLink="/solicitudes" class="enlace-cielo">Solicita el acceso</a></p>
        }
        @if (anterior(); as a) {
          <p class="sobre-cielo-2 mt-2 text-center text-[12px]">{{ a }}</p>
        }
      }
    </app-marco-sistemas>
  `,
})
export class Sistemas {
  protected readonly idp = inject(Idp);
  protected readonly mis = inject(MisSistemas);
  private readonly router = inject(Router);

  /** Hasta 4 van en una fila; desde ahí se reparten en filas parejas y lo que sobra queda al centro. */
  protected readonly columnas = computed(() => {
    const n = this.mis.lista().length;
    return n <= 4 ? Math.max(1, n) : n <= 6 || n === 9 ? 3 : 4;
  });

  /** Para que note si alguien más usó su cuenta. */
  protected readonly anterior = computed(() => {
    const s = this.idp.sesionesDe(this.idp.personaActual()?.sub ?? '').find((x) => x.sid !== this.idp.sid());
    return s ? `Tu ingreso anterior: ${fechaHora(s.inicio)} · ${s.dispositivo} · ${s.ip}` : '';
  });

  /** Con varios perfiles en el sistema, primero se elige con cuál entrar. */
  protected enlace(id: string, entrada: string, perfiles: number) {
    return perfiles > 1 ? this.router.createUrlTree(['/perfil'], { queryParams: { sistema: id } }) : this.router.parseUrl(entrada);
  }
}

// =====================================================================
// Con qué perfil entrar al sistema elegido (cuando tiene varios en él)
// =====================================================================
@Component({
  selector: 'app-elegir-perfil',
  imports: [MarcoSistemas, SelectorPerfil, RouterLink, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-marco-sistemas>
      @if (sistemaElegido(); as s) {
        <div class="animar-aparecer mx-auto w-full max-w-3xl">
          <a routerLink="/sistemas" class="enlace-cielo inline-flex items-center gap-1 text-[13.5px]"><app-icono n="flecha-izq" [tam]="15" /> Volver a los sistemas</a>
          <div class="mt-5 flex items-center gap-3.5">
            <span class="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl ring-1" [class]="s.color"><app-icono [n]="s.icono" [tam]="23" /></span>
            <div class="min-w-0">
              <p class="sobre-cielo-2 text-[13.5px]">{{ s.nombre }}</p>
              <h1 class="sobre-cielo text-[22px] leading-tight font-semibold tracking-tight sm:text-[26px]">¿Con qué perfil quieres entrar?</h1>
            </div>
          </div>
          <app-selector-perfil class="mt-6 block" [opciones]="s.opciones" [actual]="actual()" [ocupado]="ocupado()" (elegido)="elegir($event)" />
        </div>
      }
    </app-marco-sistemas>
  `,
})
export class ElegirPerfil implements OnInit {
  private readonly idp = inject(Idp);
  private readonly seg = inject(SegApi);
  private readonly vig = inject(Vigilante);
  private readonly ui = inject(Interfaz);
  private readonly router = inject(Router);
  private readonly mis = inject(MisSistemas);
  readonly sistema = input<string>();
  readonly continuar = input<string>();
  protected readonly ocupado = signal<string | null>(null);
  protected readonly sistemaElegido = computed(() => this.mis.lista().find((s) => s.id === this.sistema() && !s.cerrado));
  protected readonly actual = computed(() => this.seg.eleccion(this.idp.personaActual()?.sub ?? '', this.sistema() ?? ''));

  ngOnInit(): void {
    if ((this.sistemaElegido()?.opciones.length ?? 0) < 2) void this.router.navigateByUrl(this.destino(), { replaceUrl: true });
  }

  private destino(): string {
    const s = this.sistemaElegido();
    if (!s) return RUTA_SISTEMAS;
    const c = this.idp.destinoSeguro(this.continuar());
    return c && !c.startsWith('/perfil') ? c : s.entrada;
  }

  protected async elegir(clave: string): Promise<void> {
    const s = this.sistemaElegido();
    if (!s) return;
    this.ocupado.set(clave);
    await esperar(450);
    const op = this.vig.elegirPerfil(s.id, clave);
    if (op) await this.router.navigateByUrl(this.destino(), { replaceUrl: true });
    this.ocupado.set(null);
    if (!op) this.ui.avisar('Ya no tienes ese perfil. Elige otro.', 'peligro');
  }
}

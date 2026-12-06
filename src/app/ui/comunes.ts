import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono } from './icono';
import { Evento } from '../nucleo/modelo';
import { ETIQUETA_EVENTO, TONO_EVENTO } from '../nucleo/externos';
import { fechaHora, hace, Reloj } from '../nucleo/reloj';
import { Interfaz } from '../nucleo/ui-estado';

/** Encabezado de página con migas de pan. */
@Component({
  selector: 'app-encabezado',
  imports: [RouterLink, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav aria-label="Migas de pan" class="mb-2 hidden sm:block">
      <ol class="flex flex-wrap items-center gap-1 text-[12.5px] text-tenue">
        @for (m of ui.migas(); track $index; let ultimo = $last) {
          <li class="flex items-center gap-1">
            @if (m.url && !ultimo) {
              <a [routerLink]="m.url.split('?')[0]" [queryParams]="consulta(m.url)" class="hover:text-marca-700 hover:underline">{{ m.t }}</a>
            } @else {
              <span [attr.aria-current]="ultimo ? 'page' : null" class="text-tinta-2">{{ m.t }}</span>
            }
            @if (!ultimo) {
              <app-icono n="chevron-der" [tam]="13" />
            }
          </li>
        }
      </ol>
    </nav>
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div class="min-w-0">
        <h1 class="text-[22px] font-semibold tracking-tight text-tinta">{{ titulo() }}</h1>
      </div>
      <div class="flex flex-wrap gap-2"><ng-content /></div>
    </div>
  `,
})
export class Encabezado {
  protected readonly ui = inject(Interfaz);
  readonly titulo = input.required<string>();
  readonly sub = input('');
  /** Una miga puede traer parámetros (?pestana=personas): se separan para el enlace. */
  protected consulta(url: string): Record<string, string> | null {
    const q = url.split('?')[1];
    return q ? Object.fromEntries(new URLSearchParams(q)) : null;
  }
}

/** Línea de tiempo de eventos de la bitácora: muestra unos pocos y deja ver más sin saturar. */
@Component({
  selector: 'app-linea-tiempo',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (eventos().length) {
      <ol class="relative ml-2 border-l border-linea">
        @for (e of eventos().slice(0, visibles()); track e.id; let k = $index) {
          <li class="evento-tl relative mb-3 ml-4 last:mb-0" [style.animation-delay.ms]="k >= max() ? (k - max()) * 30 : 0">
            <span class="absolute -left-[21.5px] top-1.5 size-[11px] rounded-full ring-[3px] ring-white" [class]="punto(e)"></span>
            <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span class="text-[12.5px] font-semibold" [class]="texto(e)">{{ etiqueta(e) }}</span>
              <time class="text-[12px] text-tenue" [attr.datetime]="iso(e.t)" [title]="fh(e.t)">{{ rel(e.t) }}</time>
            </div>
            <p class="mt-0.5 line-clamp-2 text-[13px] leading-snug text-tinta-2" [title]="e.detalle">{{ e.detalle }}</p>
            <p class="text-[11.5px] text-tenue">{{ e.actor }}@if (e.dispositivo) { · {{ e.dispositivo }}}</p>
          </li>
        }
      </ol>
      @if (eventos().length > max()) {
        <div class="mt-3 flex items-center gap-2 pl-6 text-[12.5px]">
          @if (visibles() < eventos().length) {
            <button type="button" class="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-marca-700 transition-colors hover:bg-marca-50" (click)="mas()"><app-icono n="chevron-abajo" [tam]="14" /> Ver {{ Math.min(10, eventos().length - visibles()) }} más</button>
            <span class="text-tenue">· {{ visibles() }} de {{ eventos().length }}</span>
          }
          @if (visibles() > max()) {
            <button type="button" class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-tinta-2 transition-colors hover:bg-slate-100" (click)="visibles.set(max())"><app-icono n="chevron-arriba" [tam]="14" /> Mostrar menos</button>
          }
        </div>
      }
    } @else {
      <p class="flex items-center gap-2 text-tenue"><app-icono n="historial" /> Todavía no hay eventos.</p>
    }
  `,
})
export class LineaTiempo {
  private readonly reloj = inject(Reloj);
  readonly eventos = input.required<Evento[]>();
  /** Cuántos se ven al principio. */
  readonly max = input(5);
  protected readonly visibles = linkedSignal(() => this.max());
  protected readonly Math = Math;
  protected mas(): void {
    this.visibles.update((v) => Math.min(this.eventos().length, v + 10));
  }
  protected texto(e: Evento): string {
    const t = this.tono(e);
    return t === 'ok' ? 'text-emerald-700' : t === 'peligro' ? 'text-red-700' : t === 'aviso' ? 'text-amber-700' : t === 'marca' ? 'text-marca-700' : t === 'info' ? 'text-sky-700' : 'text-tinta-2';
  }
  protected etiqueta(e: Evento): string {
    return ETIQUETA_EVENTO[e.tipo];
  }
  protected tono(e: Evento): string {
    return e.resultado === 'denegado' ? 'peligro' : TONO_EVENTO[e.tipo];
  }
  protected punto(e: Evento): string {
    const t = this.tono(e);
    return t === 'ok' ? 'bg-emerald-500' : t === 'peligro' ? 'bg-red-500' : t === 'aviso' ? 'bg-amber-500' : t === 'marca' ? 'bg-marca-500' : t === 'info' ? 'bg-sky-500' : 'bg-slate-400';
  }
  protected rel(t: number): string {
    return hace(t, this.reloj.ahoraSig());
  }
  protected fh(t: number): string {
    return fechaHora(t);
  }
  protected iso(t: number): string {
    return new Date(t).toISOString();
  }
}

/** Indicador de carga. */
@Component({
  selector: 'app-cargando',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex items-center gap-2', role: 'status' },
  template: `<span class="inline-block animate-spin rounded-full border-2 border-current border-r-transparent" [style.width.px]="tam()" [style.height.px]="tam()"></span><ng-content />`,
})
export class Cargando {
  readonly tam = input(16);
}

/** Tarjeta de cifra. */
@Component({
  selector: 'app-cifra',
  imports: [Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' },
  template: `
    <a [routerLink]="url()" [queryParams]="q()" class="tarjeta flex h-full items-start gap-3 p-4 transition-colors hover:border-marca-200 hover:bg-marca-50/40">
      <span class="inline-flex size-10 items-center justify-center rounded-xl" [class]="color()"><app-icono [n]="icono()" [tam]="20" /></span>
      <span class="min-w-0">
        <span class="block text-[12.5px] text-tenue">{{ etiqueta() }}</span>
        <span class="block text-[24px] leading-tight font-semibold text-tinta num">{{ valor() }}</span>
        @if (nota()) {
          <span class="mt-0.5 block text-[12px] leading-snug text-tenue">{{ nota() }}</span>
        }
      </span>
    </a>
  `,
})
export class Cifra {
  readonly etiqueta = input.required<string>();
  readonly valor = input.required<string | number>();
  readonly icono = input('info');
  readonly nota = input('');
  readonly url = input('/admin');
  readonly q = input<Record<string, string> | null>(null);
  readonly tono = input<'marca' | 'ok' | 'aviso' | 'peligro' | 'info'>('marca');
  protected readonly color = computed(() => ({ marca: 'bg-marca-50 text-marca-700', ok: 'bg-emerald-50 text-emerald-700', aviso: 'bg-amber-50 text-amber-700', peligro: 'bg-red-50 text-red-700', info: 'bg-sky-50 text-sky-700' })[this.tono()]);
}

/** Avatar: la foto de la persona si tiene una; si no, sus iniciales. */
@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0' },
  template: `@if (foto()) {
      <img [src]="foto()" alt="" class="rounded-full bg-slate-100 object-cover ring-1 ring-white" [style.width.px]="tam()" [style.height.px]="tam()" />
    } @else {
      <span class="inline-flex items-center justify-center rounded-full font-semibold ring-1 ring-white" [class]="color()" [style.width.px]="tam()" [style.height.px]="tam()" [style.font-size.px]="tam() * 0.38">{{ iniciales() }}</span>
    }`,
})
export class Avatar {
  readonly nombre = input.required<string>();
  readonly foto = input<string | undefined>();
  readonly tam = input(36);
  protected readonly color = computed(() => {
    const paleta = ['bg-marca-100 text-marca-700', 'bg-sky-100 text-sky-700', 'bg-teal-100 text-teal-700', 'bg-amber-100 text-amber-800', 'bg-rose-100 text-rose-700', 'bg-emerald-100 text-emerald-700', 'bg-indigo-100 text-indigo-700', 'bg-orange-100 text-orange-700'];
    let h = 0;
    for (const c of this.nombre()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return paleta[h % paleta.length];
  });
  protected readonly iniciales = computed(() =>
    this.nombre()
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join('')
      .toUpperCase(),
  );
}

export const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

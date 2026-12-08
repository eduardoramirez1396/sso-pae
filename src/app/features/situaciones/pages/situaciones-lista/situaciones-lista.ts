import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { AlcancesService } from '@features/alcances/services/alcances.service';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { Menu } from '@shared/ui/menu-contextual/menu.directive';
import { SituacionesService } from '../../services/situaciones.service';
import { Situacion } from '../../models/situacion.model';
import { activasDe, conMayuscula, enCurso, ESTADOS } from '../../utils/situacion.util';

@Component({
  selector: 'app-situaciones-lista',
  imports: [Encabezado, Icono, Menu, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado titulo="Situaciones">
      @if (puedeCrear()) {
        <a class="btn-primario" routerLink="/situaciones/nueva"><app-icono n="mas" [tam]="16" /> Nueva situación</a>
      }
    </app-encabezado>
    <p class="mt-1 text-tinta-2">Cambian las reglas por un tiempo y solo donde pasan. Al terminar, todo vuelve a lo normal.</p>

    <div class="mt-4 flex flex-wrap items-center gap-2">
      <label class="relative min-w-56 flex-1 sm:max-w-sm">
        <app-icono n="buscar" [tam]="16" class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-tenue" />
        <input
          #caja
          class="campo !pl-9"
          type="search"
          aria-label="Buscar una situación"
          placeholder="Buscar"
          autocomplete="off"
          [value]="texto()"
          (input)="texto.set(caja.value)" />
      </label>
      <div class="flex flex-wrap gap-1.5" role="group" aria-label="A qué le pasa">
        @for (a of alcancesService.lista(); track a.id) {
          <button
            type="button"
            class="chip-filtro !min-h-10"
            [class.activo]="alcance() === a.id"
            [attr.aria-pressed]="alcance() === a.id"
            (click)="alcance.set(alcance() === a.id ? '' : a.id)">
            <app-icono [n]="a.icono" [tam]="15" /> {{ a.t }}
          </button>
        }
      </div>
    </div>

    <div class="tarjetas escalonar mt-3">
      @for (s of lista(); track s.id) {
        <a
          class="tarjeta tarjeta-cuerpo group flex flex-col hover:border-marca-300"
          [class.!border-sky-300]="s.activa"
          [class.!bg-sky-50]="s.activa"
          [routerLink]="['/situaciones', s.id]"
          [appMenu]="menu"
          [menuDe]="s.enCurso"
          [menuTitulo]="s.nombre"
          (menuElegido)="hacer($event, s.id)">
          <span class="flex items-center gap-3">
            <span class="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-800"
              ><app-icono [n]="s.icono" [tam]="22"
            /></span>
            <b class="min-w-0 flex-1 text-[15.5px]">{{ s.nombre }}</b>
            <app-icono n="chevron-der" [tam]="16" class="text-tenue transition-transform group-hover:translate-x-0.5" />
          </span>
          <span class="mt-2.5 block flex-1 text-[13px] text-tinta-2">{{ s.descripcion }}</span>
          @if (s.donde) {
            <b class="mt-2 block text-[13px] font-medium text-sky-900">{{ s.donde }}</b>
          }
          <span class="mt-3 flex items-center gap-2 text-[13px]">
            <span class="flex-1 font-medium">{{ s.cambia }}</span>
            <span [class]="'i-' + s.estado.tono">{{ s.estado.t }}</span>
          </span>
        </a>
      } @empty {
        <p class="tarjeta tarjeta-cuerpo py-10 text-center text-tenue sm:col-span-2 xl:col-span-3">
          {{ texto() || alcance() ? 'No hay situaciones con ese filtro.' : 'Todavía no hay situaciones.' }}
        </p>
      }
    </div>
  `,
})
export class SituacionesLista {
  private readonly situacionesService = inject(SituacionesService);
  protected readonly alcancesService = inject(AlcancesService);
  private readonly reglasService = inject(ReglasService);
  private readonly sesionService = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly puedeCrear = computed(() => this.sesionService.puede('REG/REG/MOD'));
  protected readonly texto = signal('');
  protected readonly alcance = signal('');
  protected readonly lista = computed(() => {
    const l = this.situacionesService.buscar(this.texto(), this.todas()).map((s) => this.tarjeta(s));
    return l.filter((s) => !this.alcance() || s.alcance === this.alcance());
  });
  // Primero las que están pasando.
  private readonly todas = computed(() => {
    const hoy = this.situacionesService.hoy();
    const puntos = (s: Situacion) => (activasDe(s, hoy).length ? 2 : enCurso(s, hoy).length ? 1 : 0);
    return [...this.situacionesService.lista()].sort((a, b) => puntos(b) - puntos(a));
  });

  constructor() {
    inject(InterfazService).fijar('Situaciones', []);
  }

  protected readonly menu = (enCurso: boolean): ItemMenu[] => {
    const activa = this.sesionService.puede('REG/REG/PUB');
    return [
      { id: 'abrir', etiqueta: 'Abrir', icono: 'entrar' },
      ...(activa ? [{ id: 'activar', etiqueta: enCurso ? 'Activar en otro' : 'Activar', icono: 'play' }] : []),
      ...(activa && enCurso ? [{ id: 'terminar', etiqueta: 'Terminar', icono: 'check' }] : []),
      ...(this.puedeCrear() ? [{ id: 'editar', etiqueta: 'Editar', icono: 'lapiz', separa: true }] : []),
    ];
  };

  protected hacer(id: string, situacion: string): void {
    void this.router.navigate(['/situaciones', situacion, ...(id === 'abrir' ? [] : [id])]);
  }

  private tarjeta(s: Situacion) {
    const hoy = this.situacionesService.hoy();
    const cuantas = (n: number) => `${n} ${n === 1 ? 'regla' : 'reglas'}`;
    const rigen = this.reglasService.cambianCon(s.nombre).length;
    const previstas = this.reglasService.conSituacion(s.nombre).length;
    const ya = activasDe(s, hoy);
    const curso = ya.length ? ya : enCurso(s, hoy);
    return {
      id: s.id,
      nombre: s.nombre,
      alcance: s.alcance,
      icono: this.alcancesService.de(s.alcance).icono,
      descripcion: s.descripcion,
      cambia: !rigen && previstas ? `${cuantas(previstas)} sin publicar` : `Cambia ${cuantas(rigen)}`,
      activa: ya.length > 0,
      enCurso: curso.length > 0,
      donde: curso.length ? conMayuscula(this.situacionesService.donde(s, curso)) : '',
      estado: ya.length ? ESTADOS.activa : curso.length ? ESTADOS.programada : ({ t: 'Sin activar', tono: 'neutra' } as const),
    };
  }
}

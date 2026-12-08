import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { Menu } from '@shared/ui/menu-contextual/menu.directive';
import { SituacionesService } from '../../services/situaciones.service';
import { alcanceDe } from '../../data/alcances.data';
import { activasDe, conMayuscula, dondeActivas, enCurso, ESTADOS } from '../../utils/situacion.util';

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
    <p class="mt-1 text-tinta-2">
      Cambian las reglas por un tiempo en un lugar, un lote, un proveedor o un colegio. Al terminar, todo vuelve a lo normal.
    </p>

    <div class="tarjetas escalonar mt-4">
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
        <p class="tarjeta tarjeta-cuerpo py-10 text-center text-tenue sm:col-span-2 xl:col-span-3">Todavía no hay situaciones.</p>
      }
    </div>
  `,
})
export class SituacionesLista {
  private readonly situacionesService = inject(SituacionesService);
  private readonly reglasService = inject(ReglasService);
  private readonly sesionService = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly puedeCrear = computed(() => this.sesionService.puede('REG/REG/MOD'));
  protected readonly lista = computed(() => {
    const hoy = this.situacionesService.hoy();
    const cuantas = (n: number) => `${n} ${n === 1 ? 'regla' : 'reglas'}`;
    return this.situacionesService.lista().map((s) => {
      const rigen = this.reglasService.cambianCon(s.nombre).length;
      const previstas = this.reglasService.conSituacion(s.nombre).length;
      const ya = activasDe(s, hoy);
      const curso = ya.length ? ya : enCurso(s, hoy);
      return {
        id: s.id,
        nombre: s.nombre,
        icono: alcanceDe(s.alcance).icono,
        descripcion: s.descripcion,
        cambia: !rigen && previstas ? `${cuantas(previstas)} sin publicar` : `Cambia ${cuantas(rigen)}`,
        activa: ya.length > 0,
        enCurso: curso.length > 0,
        donde: curso.length ? conMayuscula(dondeActivas(s, curso)) : '',
        estado: ya.length ? ESTADOS.activa : curso.length ? ESTADOS.programada : ({ t: 'Sin activar', tono: 'neutra' } as const),
      };
    });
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
}

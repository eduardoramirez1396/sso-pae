import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { SituacionesService } from '../../services/situaciones.service';

@Component({
  selector: 'app-situacion-formulario',
  imports: [Encabezado, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-encabezado [titulo]="actual() ? 'Editar situación' : 'Nueva situación'" />
    <form class="mt-4 grid gap-3" novalidate (submit)="$event.preventDefault(); guardar()">
      <section class="tarjeta tarjeta-cuerpo grid gap-4 lg:grid-cols-2">
        <div>
          <label class="etiqueta requerido" for="s-nombre">Nombre</label>
          <input
            #n
            id="s-nombre"
            class="campo"
            maxlength="50"
            autocomplete="off"
            placeholder="Por ejemplo, Fenómeno de El Niño"
            [value]="nombre()"
            [disabled]="usada()"
            [attr.aria-invalid]="tocado() && !!error()"
            (input)="nombre.set(n.value); tocado.set(true)" />
          <p class="error-campo" aria-live="polite">{{ tocado() ? error() : '' }}</p>
          @if (usada()) {
            <p class="ayuda">El nombre no se cambia porque hay reglas que ya la usan.</p>
          }
        </div>
        <div>
          <label class="etiqueta" for="s-descripcion">Cuándo se activa</label>
          <textarea
            #d
            id="s-descripcion"
            rows="3"
            maxlength="200"
            class="campo !h-auto py-2"
            [value]="descripcion()"
            (input)="descripcion.set(d.value)"></textarea>
        </div>
      </section>
      <div class="flex justify-end gap-2">
        <a class="btn" [routerLink]="actual() ? ['/situaciones', id()] : ['/situaciones']">Cancelar</a>
        <button type="submit" class="btn-primario" [disabled]="!!error()">{{ actual() ? 'Guardar' : 'Crear situación' }}</button>
      </div>
    </form>
  `,
})
export class SituacionFormulario {
  private readonly situacionesService = inject(SituacionesService);
  private readonly reglasService = inject(ReglasService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly id = input('');

  protected readonly actual = computed(() => this.situacionesService.situacion(this.id()));
  protected readonly nombre = linkedSignal(() => this.actual()?.nombre ?? '');
  protected readonly descripcion = linkedSignal(() => this.actual()?.descripcion ?? '');
  protected readonly tocado = signal(false);
  protected readonly usada = computed(() => !!this.actual() && this.reglasService.nombranSituacion(this.actual()!.nombre));
  protected readonly error = computed(() => this.situacionesService.errorNombre(this.nombre(), this.id()));

  constructor() {
    effect(() => {
      const s = this.actual();
      if (this.id() && !s) return void this.router.navigate(['/situaciones'], { replaceUrl: true });
      this.interfazService.fijar(
        s ? 'Editar situación' : 'Nueva situación',
        s
          ? [{ t: 'Situaciones', url: '/situaciones' }, { t: s.nombre, url: `/situaciones/${s.id}` }, { t: 'Editar' }]
          : [{ t: 'Situaciones', url: '/situaciones' }, { t: 'Nueva situación' }],
      );
    });
  }

  protected guardar(): void {
    this.tocado.set(true);
    if (this.error()) return;
    const d = { nombre: this.nombre(), descripcion: this.descripcion() };
    try {
      const s = this.actual();
      if (s) this.situacionesService.cambiar(s.id, d, this.usada());
      const id = s?.id ?? this.situacionesService.crear(d).id;
      this.interfazService.avisar(s ? 'Se guardó la situación.' : 'Se creó. Ahora úsala en las reglas que deben cambiar.');
      void this.router.navigate(['/situaciones', id], { replaceUrl: true });
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}

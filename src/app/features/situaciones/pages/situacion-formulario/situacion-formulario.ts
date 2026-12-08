import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { OpcionesTarjeta } from '@shared/ui/opciones-tarjeta/opciones-tarjeta';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { ALCANCES } from '../../data/alcances.data';
import { Alcance } from '../../models/situacion.model';
import { SituacionesService } from '../../services/situaciones.service';

const EJEMPLOS: Record<Alcance, string> = {
  lugar: 'Huaico',
  lote: 'Lote vencido',
  proveedor: 'Proveedor sin transporte',
  colegio: 'Colegio sin agua',
};

@Component({
  selector: 'app-situacion-formulario',
  imports: [Encabezado, OpcionesTarjeta, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './situacion-formulario.html',
})
export class SituacionFormulario {
  private readonly situacionesService = inject(SituacionesService);
  private readonly reglasService = inject(ReglasService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly id = input('');

  protected readonly ALCANCES = ALCANCES;
  protected readonly EJEMPLOS = EJEMPLOS;
  protected readonly actual = computed(() => this.situacionesService.situacion(this.id()));
  protected readonly nombre = linkedSignal(() => this.actual()?.nombre ?? '');
  protected readonly descripcion = linkedSignal(() => this.actual()?.descripcion ?? '');
  protected readonly alcance = linkedSignal<Alcance>(() => this.actual()?.alcance ?? 'lugar');
  protected readonly activada = computed(() => !!this.actual()?.activaciones.length);
  protected readonly cambio = computed(() => {
    const s = this.actual();
    return !s || s.nombre !== this.nombre().trim() || s.descripcion !== this.descripcion().trim() || s.alcance !== this.alcance();
  });
  protected readonly tocado = signal(false);
  protected readonly usada = computed(() => !!this.actual() && this.reglasService.nombranSituacion(this.actual()!.nombre));
  protected readonly error = computed(() => this.situacionesService.errorNombre(this.nombre(), this.id()));
  protected readonly parecida = computed(() => (this.actual() ? '' : this.situacionesService.parecida(this.nombre())));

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
    const d = { nombre: this.nombre(), descripcion: this.descripcion(), alcance: this.alcance() };
    try {
      const s = this.actual();
      if (s) {
        this.situacionesService.cambiar(s.id, d, this.usada());
        this.reglasService.renombrarSituacion(s.nombre, this.situacionesService.situacion(s.id)!.nombre);
      }
      const id = s?.id ?? this.situacionesService.crear(d).id;
      this.interfazService.avisar(s ? 'Se guardó la situación.' : 'Se creó. Ahora úsala en las reglas que deben cambiar.');
      void this.router.navigate(['/situaciones', id], { replaceUrl: true });
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}

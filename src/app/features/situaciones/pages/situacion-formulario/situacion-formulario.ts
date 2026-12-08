import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { NuevoAlcance } from '@features/alcances/components/nuevo-alcance/nuevo-alcance';
import { LUGAR } from '@features/alcances/data/alcances.data';
import { AlcancesService } from '@features/alcances/services/alcances.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionesTarjeta } from '@shared/ui/opciones-tarjeta/opciones-tarjeta';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { SituacionesService } from '../../services/situaciones.service';

const EJEMPLOS: Record<string, string> = {
  lugar: 'Huaico',
  lote: 'Lote vencido',
  proveedor: 'Proveedor sin transporte',
  colegio: 'Colegio sin agua',
};

const COLUMNAS: Record<number, string> = { 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5' };
const ANCHOS: Record<number, string> = { 2: 'lg:col-span-2', 3: 'lg:col-span-3', 4: 'lg:col-span-4' };

@Component({
  selector: 'app-situacion-formulario',
  imports: [Encabezado, Icono, NuevoAlcance, OpcionesTarjeta, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './situacion-formulario.html',
})
export class SituacionFormulario {
  private readonly situacionesService = inject(SituacionesService);
  protected readonly alcancesService = inject(AlcancesService);
  private readonly reglasService = inject(ReglasService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly id = input('');

  protected readonly agregando = signal(false);
  protected readonly actual = computed(() => this.situacionesService.situacion(this.id()));
  protected readonly nombre = linkedSignal(() => this.actual()?.nombre ?? '');
  protected readonly descripcion = linkedSignal(() => this.actual()?.descripcion ?? '');
  protected readonly alcance = linkedSignal(() => this.actual()?.alcance ?? LUGAR);
  protected readonly ejemplo = computed(() => (EJEMPLOS[this.alcance()] ? `Por ejemplo, ${EJEMPLOS[this.alcance()]}` : 'Qué le pasa'));
  // Con la de agregar, que no sobren espacios en la última fila.
  private readonly enFila = computed(() => {
    const n = this.alcancesService.lista().length + (this.activada() ? 0 : 1);
    return n % 4 === 0 ? 4 : n % 5 === 0 ? 5 : n % 3 === 0 ? 3 : 4;
  });
  protected readonly columnas = computed(() => COLUMNAS[this.enFila()]);
  protected readonly anchoOtro = computed(() => {
    const n = this.alcancesService.lista().length;
    return `${n % 2 ? '' : 'max-lg:sm:col-span-2'} ${ANCHOS[this.enFila() - (n % this.enFila())] ?? ''}`;
  });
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

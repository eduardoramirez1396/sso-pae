import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { HistorialCambios } from '@features/bitacora/components/historial-cambios/historial-cambios';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { ElegirIcono } from '@shared/ui/elegir-icono/elegir-icono';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { textoCatalogo } from '@shared/utils/texto.util';
import { LUGAR } from '../../data/alcances.data';
import { ICONOS_ALCANCE } from '../../data/iconos-alcance.data';
import { AlcancesService } from '../../services/alcances.service';
import { UsoAlcancesService } from '../../services/uso-alcances.service';
import { iconoPara, nombreAlcance } from '../../utils/alcance.util';

@Component({
  selector: 'app-alcance-formulario',
  imports: [ElegirIcono, Encabezado, HistorialCambios, Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './alcance-formulario.html',
})
export class AlcanceFormulario {
  private readonly alcancesService = inject(AlcancesService);
  private readonly usoAlcancesService = inject(UsoAlcancesService);
  private readonly sesionService = inject(SesionService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly id = input('');

  protected readonly ICONOS = ICONOS_ALCANCE;
  protected readonly actual = computed(() => this.alcancesService.alcance(this.id()));
  protected readonly edita = computed(() => this.sesionService.puede('REG/REG/MOD'));
  protected readonly nombre = linkedSignal(() => this.actual()?.nombre ?? '');
  protected readonly ejemplo = linkedSignal(() => this.actual()?.ejemplo ?? '');
  // Al agregar, sale del nombre hasta que se elige otro.
  private readonly elegido = signal('');
  protected readonly icono = linkedSignal(() => this.elegido() || (this.actual()?.icono ?? iconoPara(this.nombre())));
  protected readonly tocado = signal(false);
  protected readonly fijo = computed(() => (this.actual() ? this.usoAlcancesService.nombreFijo(this.id()) : ''));
  protected readonly error = computed(() => this.alcancesService.error(this.nombre(), this.id()));
  protected readonly cambio = computed(() => {
    const a = this.actual();
    return !a || a.nombre !== nombreAlcance(this.nombre()) || a.ejemplo !== textoCatalogo(this.ejemplo()) || a.icono !== this.icono();
  });
  protected readonly situaciones = computed(() => this.usoAlcancesService.situaciones(this.id()));
  protected readonly sinUso = computed(() => !!this.actual() && this.id() !== LUGAR && !this.situaciones().length);

  constructor() {
    effect(() => {
      const a = this.actual();
      if (this.id() && !a) return void this.router.navigate(['/alcances'], { replaceUrl: true });
      const t = a?.nombre ?? 'Agregar';
      this.interfazService.fijar(t, [{ t: 'Catálogos' }, { t: 'A qué le pasa', url: '/alcances' }, { t }]);
    });
  }

  protected guardar(): void {
    this.tocado.set(true);
    if (this.error() || !this.cambio()) return;
    const d = { nombre: this.nombre(), ejemplo: this.ejemplo(), icono: this.icono() };
    this.hacer(this.actual() ? 'Se guardó.' : 'Se agregó. Ya se puede elegir al crear una situación.', () => {
      if (this.actual()) this.usoAlcancesService.cambiar(this.id(), d);
      else this.alcancesService.crear(d);
    });
  }

  protected quitar(): void {
    this.hacer('Se quitó.', () => this.usoAlcancesService.quitar(this.id()));
  }

  private hacer(listo: string, fn: () => void): void {
    try {
      fn();
      this.interfazService.avisar(listo);
      void this.router.navigate(['/alcances'], { replaceUrl: true });
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}

import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { HistorialCambios } from '@features/bitacora/components/historial-cambios/historial-cambios';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { textoCatalogo } from '@shared/utils/texto.util';
import { CategoriasService } from '../../services/categorias.service';
import { UsoCategoriasService } from '../../services/uso-categorias.service';

@Component({
  selector: 'app-categoria-formulario',
  imports: [Encabezado, HistorialCambios, Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './categoria-formulario.html',
})
export class CategoriaFormulario {
  private readonly categoriasService = inject(CategoriasService);
  private readonly usoCategoriasService = inject(UsoCategoriasService);
  private readonly reglasService = inject(ReglasService);
  private readonly sesionService = inject(SesionService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly id = input('');

  protected readonly actual = computed(() => this.categoriasService.categoria(this.id()));
  protected readonly edita = computed(() => this.sesionService.puede('REG/REG/MOD'));
  protected readonly nombre = linkedSignal(() => this.actual()?.nombre ?? '');
  protected readonly tocado = signal(false);
  private readonly repetida = computed(() => {
    const c = this.categoriasService.llamada(this.nombre());
    return c?.id === this.id() ? undefined : c;
  });
  // Cambiarle el nombre por el de otra las junta.
  protected readonly seUne = computed(() => (this.actual() ? this.repetida() : undefined));
  protected readonly error = computed(
    () =>
      this.usoCategoriasService.error(this.nombre()) || (!this.actual() && this.repetida() ? `Ya existe ${this.repetida()!.nombre}.` : ''),
  );
  protected readonly cambio = computed(() => textoCatalogo(this.nombre()) !== this.actual()?.nombre);
  protected readonly reglas = computed(() =>
    this.usoCategoriasService.reglas(this.actual()?.nombre ?? ' ').map((r) => ({ codigo: r.codigo, nombre: this.reglasService.nombre(r) })),
  );
  protected readonly sinUso = computed(
    () => !!this.actual() && !this.reglas().length && !this.usoCategoriasService.procesos(this.actual()!.nombre).length,
  );

  constructor() {
    effect(() => {
      const c = this.actual();
      if (this.id() && !c) return void this.router.navigate(['/categorias'], { replaceUrl: true });
      const t = c?.nombre ?? 'Nueva categoría';
      this.interfazService.fijar(t, [{ t: 'Catálogos' }, { t: 'Categorías', url: '/categorias' }, { t }]);
    });
  }

  protected guardar(): void {
    this.tocado.set(true);
    if (this.error() || !this.cambio()) return;
    const c = this.actual();
    const t = this.seUne() ? 'Quedaron en una sola.' : c ? 'Se guardó la categoría.' : 'Se creó la categoría.';
    this.hacer(t, () => {
      if (c) this.usoCategoriasService.renombrar(c.id, this.nombre());
      else this.usoCategoriasService.crear(this.nombre());
    });
  }

  protected quitar(): void {
    this.hacer('Se quitó la categoría.', () => this.usoCategoriasService.quitar(this.id()));
  }

  private hacer(listo: string, fn: () => void): void {
    try {
      fn();
      this.interfazService.avisar(listo);
      void this.router.navigate(['/categorias'], { replaceUrl: true });
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}

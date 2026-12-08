import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { HistorialCambios } from '@features/bitacora/components/historial-cambios/historial-cambios';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Etiquetas } from '@shared/ui/etiquetas/etiquetas';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { DefinicionDatoCampos } from '../../components/definicion-dato/definicion-dato';
import { nombreTipo } from '../../data/tipos-dato.data';
import { DefinicionDato } from '../../models/dato.model';
import { DatosService } from '../../services/datos.service';
import { ReglasService } from '../../services/reglas.service';

@Component({
  selector: 'app-dato-formulario',
  imports: [DefinicionDatoCampos, Encabezado, Etiquetas, HistorialCambios, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dato-formulario.html',
})
export class DatoFormulario {
  private readonly datosService = inject(DatosService);
  private readonly reglasService = inject(ReglasService);
  private readonly sesionService = inject(SesionService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly id = input('');

  protected readonly actual = computed(() => this.datosService.lista().find((d) => d.id === this.id()));
  protected readonly def = linkedSignal<DefinicionDato>(() => this.actual() ?? { nombre: '', tipo: 'lista', opciones: [] });
  protected readonly edita = computed(() => this.sesionService.puede('REG/REG/MOD'));
  protected readonly reglas = computed(() =>
    this.reglasService.conDato(this.id()).map((r) => ({ codigo: r.codigo, nombre: this.reglasService.nombre(r) })),
  );
  // Si una regla ya lo usa, solo se le agregan opciones.
  protected readonly fijas = computed(() => (this.reglas().length ? (this.actual()?.opciones ?? []) : []));
  protected readonly lectura = computed(() => {
    const d = this.def();
    return `${nombreTipo(d.tipo)}${d.unidad ? `, en ${d.unidad}` : ''}`;
  });
  protected readonly error = computed(() => this.datosService.error(this.def(), this.id()));
  protected readonly cambio = computed(() => JSON.stringify(this.def()) !== JSON.stringify(this.actual()));

  constructor() {
    effect(() => {
      const d = this.actual();
      if (this.id() && !d) return void this.router.navigate(['/datos'], { replaceUrl: true });
      const t = d?.nombre ?? 'Nuevo dato';
      this.interfazService.fijar(t, [{ t: 'Catálogos' }, { t: 'Datos', url: '/datos' }, { t }]);
    });
  }

  protected opciones(l: string[]): void {
    this.def.update((d) => ({ ...d, opciones: [...this.fijas(), ...l.filter((o) => !this.fijas().includes(o))] }));
  }

  protected guardar(): void {
    if (this.error()) return;
    try {
      const d = this.actual();
      if (d) this.datosService.corregir(d.id, this.def(), this.reglas().length > 0);
      else this.datosService.crear(this.def());
      this.interfazService.avisar(d ? 'Se guardó el dato.' : 'Se creó el dato.');
      void this.router.navigate(['/datos'], { replaceUrl: true });
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}

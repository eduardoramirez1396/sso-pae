import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { fecha } from '@core/tiempo/fechas.util';
import { Avatar } from '@shared/ui/avatar/avatar';
import { DarAccesoStore } from '../dar-acceso.store';

@Component({
  selector: 'app-resumen-acceso',
  imports: [Avatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resumen-acceso.html',
  host: { class: 'contents' },
})
export class ResumenAcceso {
  protected readonly acceso = inject(DarAccesoStore);

  protected readonly fecha = fecha;
  private readonly ultimaComa = /, (?=[^,]*$)/;
  protected readonly nombresSel = computed(() =>
    this.acceso
      .perfilesSel()
      .map((p) => p.nombre)
      .join(', ')
      .replace(this.ultimaComa, ' y '),
  );
  protected readonly appSel = computed(() =>
    [...new Set(this.acceso.perfilesSel().map((p) => this.acceso.nombreApp(p.app)))].join(', ').replace(this.ultimaComa, ' y '),
  );
}

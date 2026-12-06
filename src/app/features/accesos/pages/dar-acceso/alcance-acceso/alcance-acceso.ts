import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { DIA, fecha, isoLocal } from '@core/tiempo/fechas.util';
import { UnidadesService } from '@features/unidades/services/unidades.service';
import { AreaTexto } from '@shared/ui/area-texto/area-texto';
import { Ayuda } from '@shared/ui/ayuda/ayuda';
import { AYUDA } from '@shared/ui/ayuda/textos-ayuda.data';
import { CampoFecha } from '@shared/ui/campo-fecha/campo-fecha';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { MOTIVOS_ACCESO } from '../dar-acceso.data';
import { Vence } from '../dar-acceso.model';
import { DarAccesoStore } from '../dar-acceso.store';

@Component({
  selector: 'app-alcance-acceso',
  imports: [AreaTexto, Ayuda, CampoFecha, FormsModule, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './alcance-acceso.html',
  viewProviders: [{ provide: ControlContainer, useExisting: NgForm }],
  host: { class: 'columna' },
})
export class AlcanceAcceso {
  private readonly unidadesService = inject(UnidadesService);
  protected readonly acceso = inject(DarAccesoStore);

  protected readonly fecha = fecha;
  protected readonly MOTIVOS = MOTIVOS_ACCESO;
  protected readonly AYUDA = AYUDA;
  protected readonly VENCE: { id: Vence; t: string }[] = [
    { id: 'sin', t: 'Sin fecha de fin' },
    { id: '30', t: '30 días' },
    { id: '90', t: '90 días' },
    { id: '180', t: '6 meses' },
    { id: 'fecha', t: 'Elegir fecha' },
  ];
  protected readonly manana = isoLocal(Date.now() + DIA);
  protected readonly ambitosOpc = computed<OpcionSelector[]>(() => this.unidadesService.ambitos().map((a) => ({ valor: a, etiqueta: a })));
}

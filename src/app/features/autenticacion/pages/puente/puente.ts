import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PuenteService } from '../../services/puente.service';

@Component({ selector: 'app-puente', changeDetection: ChangeDetectionStrategy.OnPush, template: '' })
export class Puente {
  constructor() {
    inject(PuenteService).iniciar();
  }
}

import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RelojService } from '@core/tiempo/reloj.service';
import { PAPELITOS } from '../../data/papelitos.data';
import { ESCOLARES } from '../../data/mesa.data';
import { Personaje } from '../../models/personaje.model';
import { DePie } from '../de-pie/de-pie';

@Component({
  selector: 'app-todo-listo',
  imports: [DePie],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'todo-listo tarjeta' },
  templateUrl: './todo-listo.html',
})
export class TodoListo {
  readonly titulo = input.required<string>();
  readonly detalle = input.required<string>();

  protected readonly papelitos = PAPELITOS;
  protected readonly nino = ninoDelDia(inject(RelojService).ahora());
  protected readonly falda = this.nino.peinado === 'trenzas' || this.nino.peinado === 'recogido';
}

function ninoDelDia(ms: number): Personaje {
  return { ...ESCOLARES[new Date(ms).getDate() % ESCOLARES.length], come: false, ojos: 'felices' };
}

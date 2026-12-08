import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, model, viewChild } from '@angular/core';
import { Icono } from '@shared/ui/icono/icono';
import { SustentosService } from '../../services/sustentos.service';
import { guiaSustento } from '../../utils/guia-sustento.util';

const MAXIMO = 300;

// Escribir el sustento con ayuda: qué le falta y qué normas suelen respaldar una regla como esta.
@Component({
  selector: 'app-campo-sustento',
  imports: [Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './campo-sustento.html',
})
export class CampoSustento {
  private readonly sustentosService = inject(SustentosService);

  readonly idCampo = input.required<string>();
  readonly valor = model.required<string>();
  readonly pista = input('Norma o documento que la respalda');
  // De qué trata lo que se está respaldando.
  readonly tema = input('');
  readonly proceso = input('');
  readonly regla = input('');

  private readonly caja = viewChild.required<ElementRef<HTMLTextAreaElement>>('caja');
  protected readonly guia = computed(() => guiaSustento(this.valor()));
  protected readonly recomendadas = computed(() =>
    this.sustentosService.para(this.tema(), this.proceso(), this.valor(), this.regla()).filter((r) => this.cabe(r.cita)),
  );

  private cabe(cita: string): boolean {
    return this.valor().trim().length + cita.length + 2 <= MAXIMO;
  }

  protected usar(cita: string): void {
    const antes = this.valor().trim().replace(/[.;]$/, '');
    this.poner(antes ? `${antes}; ${cita}` : cita);
  }

  protected agregar(t: string): void {
    const antes = this.valor().trimEnd();
    this.poner((antes + (antes ? t : t.replace(/^[,\s]+/, ''))).slice(0, MAXIMO));
  }

  private poner(t: string): void {
    this.valor.set(t);
    setTimeout(() => {
      const c = this.caja().nativeElement;
      c.focus();
      c.setSelectionRange(t.length, t.length);
    });
  }
}

import { ChangeDetectionStrategy, Component, ElementRef, inject, input, signal } from '@angular/core';

let secuencia = 0;

/**
 * Un ? junto a un término difícil. Al pasar el mouse (o con el teclado, o con un toque en el celular)
 * aparece con suavidad una explicación corta. Usarlo solo donde de verdad hace falta.
 * Uso: <app-ayuda titulo="Ámbito" texto="Dónde vale el acceso…" />
 */
@Component({
  selector: 'app-ayuda',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ayuda', '[class.izq]': "lado() === 'izq'", '[class.abierta]': 'abierta()', '(document:click)': 'fuera($event)', '(keydown.escape)': 'abierta.set(false)' },
  template: `<button type="button" class="ayuda-boton" [attr.aria-label]="'¿Qué es ' + (titulo() || 'esto') + '?'" [attr.aria-describedby]="id" [attr.aria-expanded]="abierta()" (click)="alternar($event)">?</button><span class="ayuda-globo" role="tooltip" [id]="id">@if (titulo()) {<b>{{ titulo() }}</b>}{{ texto() }}</span>`,
})
export class Ayuda {
  private readonly el = inject(ElementRef<HTMLElement>);
  readonly texto = input.required<string>();
  readonly titulo = input('');
  /** izq cuando el ? está cerca del borde derecho. */
  readonly lado = input<'centro' | 'izq'>('centro');
  protected readonly abierta = signal(false);
  protected readonly id = `ayuda-${++secuencia}`;

  protected alternar(e: Event): void {
    // Dentro de un <label> no debe marcar la casilla ni enfocar el campo.
    e.preventDefault();
    e.stopPropagation();
    this.abierta.update((v) => !v);
  }
  protected fuera(e: Event): void {
    if (this.abierta() && !this.el.nativeElement.contains(e.target as Node)) this.abierta.set(false);
  }
}

/** Textos de ayuda que se repiten en varias pantallas. */
export const AYUDA = {
  ambito: 'De qué unidad verá y registrará datos con este perfil. Ejemplo: con ámbito UT XYZ solo trabaja con los datos de UT XYZ. Ya viene puesto el de su unidad; cámbialo solo si trabajará para otra.',
  perfil: 'Lo que la persona puede hacer dentro del aplicativo: qué opciones ve y qué botones puede usar. Alguien puede tener varios perfiles.',
  acceso: 'Un acceso es un perfil en un aplicativo, con un ámbito y, si quieres, una fecha de fin. Es lo único que da permisos.',
  tipo: 'Define cómo ingresa: si usa doble factor, cuánto dura su sesión y cuándo se bloquea. Cada tipo tiene su política de ingreso.',
  cargo: 'Su puesto de trabajo. Es solo informativo: no da permisos. Lo que puede hacer lo deciden sus accesos.',
  unidad: 'Dónde trabaja la persona. Decide quién la administra (el responsable de accesos de esa unidad) y qué accesos a grupos le llegan solos.',
  organizador: 'Una persona de la unidad que registra a sus compañeros y les da accesos, sin esperar a tecnología. Solo en su unidad, solo en los sistemas y perfiles que se le permitan, y nunca perfiles de seguridad.',
  automatico: 'Si lo marcas, quien se registre después en este grupo recibe el acceso solo, sin que nadie lo dé a mano.',
} as const;

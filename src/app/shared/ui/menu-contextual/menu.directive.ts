import { Directive, inject, input, output } from '@angular/core';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { InterfazService } from '@core/interfaz/interfaz.service';

// Clic derecho, la tecla de menú o mantener presionado con el dedo. En una caja de texto queda el menú del navegador, para copiar y pegar.
@Directive({ selector: '[appMenu]', host: { '(contextmenu)': 'abrir($event)' } })
export class Menu<T> {
  private readonly interfazService = inject(InterfazService);

  // Se arma al abrirlo, para que diga lo que se puede en ese momento.
  readonly appMenu = input.required<(de: T) => ItemMenu[]>();
  readonly menuDe = input<T>();
  readonly menuTitulo = input('');
  readonly menuElegido = output<string>();

  protected abrir(e: MouseEvent): void {
    const en = e.target as HTMLElement;
    if (e.defaultPrevented || en.closest('input, textarea')) return;
    const items = this.appMenu()(this.menuDe() as T);
    if (!items.length) return;
    e.preventDefault();
    const r = en.getBoundingClientRect();
    const conTeclado = !e.clientX && !e.clientY;
    this.interfazService.abrirMenu(
      conTeclado ? r.left + 24 : e.clientX,
      conTeclado ? r.bottom : e.clientY,
      items,
      (id) => this.menuElegido.emit(id),
      this.menuTitulo() || undefined,
      en.closest<HTMLElement>('a, button, [tabindex]'),
    );
  }
}

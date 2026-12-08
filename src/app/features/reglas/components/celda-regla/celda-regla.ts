import { AfterViewInit, ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, output, signal } from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { Dato } from '../../models/dato.model';
import { Condicion, ItemRegla } from '../../models/regla.model';
import { DatosService } from '../../services/datos.service';
import { EditorReglaStore } from '../../services/editor-regla.store';
import { leerCelda, Parte, textoCelda } from '../../utils/celda.util';
import { textoToma } from '../../utils/describir.util';
import { leerToma } from '../../utils/pegar-tabla.util';
import { puedeCalcularse } from '../../utils/revisar.util';
import { limpio, partes, unir } from '../../utils/valor.util';

export type Hacia = 'abajo' | 'derecha' | 'izquierda' | 'aqui' | 'fuera';

const EJEMPLOS = { numero: '5, 5 a 10, desde 5', fecha: 'Desde 01/03/2026', texto: 'Cualquiera' };

// La celda que se está escribiendo: qué pide una fila de un dato o, sin dato, qué responde o qué le dice a la persona.
@Component({
  selector: 'app-celda-regla',
  imports: [Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-44', '(focusout)': 'salir($event)', '(keydown)': 'tecla($event)' },
  template: `
    @if (opciones(); as l) {
      <div class="flex items-center gap-1">
        @if (dato()?.tipo === 'lista') {
          <button
            type="button"
            class="h-9 shrink-0 rounded-lg px-2 text-[13px] font-semibold text-marca-700 hover:bg-marca-50"
            [attr.aria-label]="no() ? 'Pide que no sea. Cambiar a es' : 'Pide que sea. Cambiar a no es'"
            (click)="alternar()">
            {{ no() ? 'no es' : 'es' }}
          </button>
        }
        <app-selector
          class="min-w-0 flex-1"
          [compacto]="true"
          [multiple]="variasAqui()"
          [opciones]="l"
          [etiqueta]="etiqueta()"
          [placeholder]="dato() ? 'Cualquiera' : 'Elige o escribe'"
          [crear]="creable()"
          [creaFuera]="true"
          verboCrear="Agregar"
          [minimoCrear]="1"
          (creado)="agregar($event)"
          [valores]="dato() ? (condicion()?.valores ?? []) : responde()"
          (valoresChange)="pedir($event)"
          [valor]="dato() ? (condicion()?.valores?.[0] ?? '') : item().valor"
          (valorChange)="elegir($event)" />
      </div>
    } @else {
      <input
        #caja
        class="campo min-h-9 py-1"
        autocomplete="off"
        maxlength="160"
        [attr.list]="conFormulas() ? item().id + '-formulas' : null"
        [attr.aria-label]="etiqueta()"
        [attr.aria-invalid]="!!error() || null"
        [placeholder]="ejemplo()"
        [value]="texto()"
        (input)="error.set(revisar(caja.value))" />
      @if (conFormulas()) {
        <datalist [id]="item().id + '-formulas'">
          @for (f of formulas(); track f.id) {
            <option [value]="f.nombre"></option>
          }
        </datalist>
      }
      @if (error()) {
        <p class="error-campo">{{ error() }}</p>
      }
    }
  `,
})
export class CeldaRegla implements AfterViewInit {
  private readonly editor = inject(EditorReglaStore);
  private readonly datosService = inject(DatosService);
  private readonly interfazService = inject(InterfazService);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly item = input.required<ItemRegla>();
  readonly dato = input<Dato | null>(null);
  readonly mensaje = input(false);
  readonly etiqueta = input('');
  readonly cambio = output<Parte | null>();
  readonly cerrar = output<Hacia>();

  protected readonly error = signal('');
  private cerrada = false;
  private readonly salida = computed(() => this.editor.contenido().salida);
  protected readonly condicion = computed<Condicion | undefined>(() => this.item().condiciones.find((c) => c.dato === this.dato()?.id));
  protected readonly no = computed(() => this.condicion()?.op === 'ninguno');
  protected readonly formulas = computed(() => this.editor.contenido().formulas.filter((f) => f.nombre.trim()));
  protected readonly conFormulas = computed(
    () => !this.dato() && !this.mensaje() && this.formulas().length > 0 && puedeCalcularse(this.salida()),
  );
  protected readonly opciones = computed<OpcionSelector[] | null>(() => {
    if (this.mensaje()) return null;
    const d = this.dato() ?? this.salida();
    const l = d.tipo === 'lista' ? (d.opciones ?? []) : d.tipo === 'sino' ? ['Sí', 'No'] : null;
    return l && l.map((o) => ({ valor: o, etiqueta: o }));
  });
  protected readonly variasAqui = computed(() => (this.dato() ? this.dato()!.tipo === 'lista' : !!this.salida().varias));
  protected readonly responde = computed(() => partes(this.item().valor));
  protected readonly creable = computed(() => {
    const d = this.dato();
    if ((d ?? this.salida()).tipo !== 'lista') return null;
    return d ? (d.origen ? null : 'opción') : 'respuesta';
  });
  protected readonly texto = computed(() => {
    const d = this.dato();
    if (this.mensaje()) return this.item().mensaje ?? '';
    if (!d) return textoToma({ ...this.editor.contenido(), salida: { ...this.salida(), unidad: '' } }, this.item());
    const c = this.condicion();
    return c ? (textoCelda(c, d, this.editor.buscar()) ?? '') : '';
  });
  protected readonly ejemplo = computed(() => {
    const d = this.dato();
    if (this.mensaje()) return 'Mensaje para la persona';
    if (d) return EJEMPLOS[d.tipo as keyof typeof EJEMPLOS];
    return this.conFormulas() ? 'Valor o fórmula' : 'Valor';
  });

  ngAfterViewInit(): void {
    const caja = this.el.querySelector('input')!;
    caja.focus();
    caja.select();
  }

  protected revisar(t: string): string {
    const d = this.dato();
    if (!t.trim() || this.mensaje()) return '';
    return (d ? leerCelda(t, d, this.otros).error : leerToma(t, this.salida(), this.formulas()).error) ?? '';
  }

  protected pedir(valores: string[]): void {
    if (!this.dato()) return this.editor.cambiarToma(this.item().id, { valor: unir(valores), formula: undefined });
    this.cambio.emit(valores.length ? { op: this.no() ? 'ninguno' : 'alguno', valores } : null);
  }

  protected alternar(): void {
    const valores = this.condicion()?.valores ?? [];
    if (valores.length) this.cambio.emit({ op: this.no() ? 'alguno' : 'ninguno', valores });
  }

  protected elegir(valor: string): void {
    if (this.dato()) this.cambio.emit(valor ? { op: 'igual', valores: [valor] } : null);
    else this.editor.cambiarToma(this.item().id, { valor, formula: undefined });
    this.irse('aqui');
  }

  protected agregar(t: string): void {
    const d = this.dato();
    if (!d) {
      this.editor.responder(this.item().id, t);
      return this.salida().varias ? undefined : this.irse('aqui');
    }
    try {
      const o = this.datosService.agregarOpcion(d.id, t);
      this.pedir([...new Set([...(this.condicion()?.valores ?? []), o])]);
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }

  protected tecla(e: KeyboardEvent): void {
    const hacia = e.key === 'Tab' ? (e.shiftKey ? 'izquierda' : 'derecha') : e.key === 'Enter' && !e.defaultPrevented ? 'abajo' : null;
    e.stopPropagation();
    if (e.key === 'Escape') return this.irse('aqui', false);
    if (!hacia) return;
    e.preventDefault();
    this.irse(hacia);
  }

  protected salir(e: FocusEvent): void {
    if (document.hasFocus() && !this.el.contains(e.relatedTarget as Node | null)) this.irse('fuera');
  }

  // Lo que no se entiende también se guarda: queda en rojo en su celda y no se pierde.
  private irse(hacia: Hacia, guarda = true): void {
    if (this.cerrada) return;
    this.cerrada = true;
    const t = this.opciones() ? null : this.el.querySelector('input')!.value.trim();
    if (guarda && t !== null && t !== this.texto()) this.guardar(t);
    this.cerrar.emit(hacia);
  }

  private guardar(t: string): void {
    if (this.mensaje()) return this.editor.cambiarItem(this.item().id, { mensaje: t || undefined });
    const d = this.dato();
    if (d) {
      const l = leerCelda(t, d, this.otros);
      return this.cambio.emit(l.error ? { op: 'igual', valores: [t] } : (l.condicion ?? null));
    }
    const l = leerToma(t, this.salida(), this.formulas());
    this.editor.cambiarToma(this.item().id, l.toma ?? { valor: t, formula: undefined });
  }

  private readonly otros = (nombre: string): Dato | undefined =>
    [...this.formulas().map((f) => this.editor.buscar()(f.id)!), ...this.datosService.lista()].find(
      (d) => limpio(d.nombre) === limpio(nombre),
    );
}

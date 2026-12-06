import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { PREFIJO_NOMBRE } from '../../data/formulario-unidad.data';
import { DEPARTAMENTOS } from '../../data/ubigeo.data';
import { TipoUnidad } from '../../models/tipo-unidad.model';
import { Unidad } from '../../models/unidad.model';
import { TiposUnidadService } from '../../services/tipos-unidad.service';
import { UnidadesService } from '../../services/unidades.service';
import { conPrefijo, queFalta } from '../../utils/formulario-unidad.util';
import { Ubicacion } from '../ubicacion/ubicacion';

@Component({
  selector: 'app-unidad-rapida',
  imports: [FormsModule, Icono, Selector, Ubicacion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'cancelar.emit()' },
  templateUrl: './unidad-rapida.html',
})
export class UnidadRapida implements OnInit, AfterViewInit {
  private readonly tiposUnidadService = inject(TiposUnidadService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly interfazService = inject(InterfazService);
  private readonly el = inject(ElementRef<HTMLElement>);

  readonly texto = input('');
  readonly creada = output<string>();
  readonly cancelar = output<void>();

  protected readonly tipos = computed(() =>
    this.tiposUnidadService
      .tiposUnidad()
      .filter((t) => t.id !== 'sede')
      .map((t) => t.id),
  );
  protected readonly nombreTipo = (t: TipoUnidad) => this.tiposUnidadService.nombreTipo(t);
  protected readonly tipo = signal<Unidad['tipo']>('ut');
  protected readonly nombre = signal('');
  protected readonly padre = signal('');
  protected readonly codigo = signal('');
  protected readonly codigoTocado = signal(false);
  protected readonly abreviatura = signal('');
  protected readonly abrevTocada = signal(false);
  protected readonly region = signal('');
  protected readonly provincia = signal('');
  protected readonly distrito = signal('');
  protected readonly intento = signal(false);
  private readonly prefijo = computed(() => PREFIJO_NOMBRE[this.tipo()] ?? '');
  protected readonly necesitaPadre = computed(() => (this.tiposUnidadService.tipoUnidad(this.tipo())?.padre.length ?? 0) > 0);
  protected readonly nombreFinal = computed(() => conPrefijo(this.nombre(), this.prefijo()));
  protected readonly padres = computed<OpcionSelector[]>(() => {
    const permitidos = this.tiposUnidadService.tipoUnidad(this.tipo())?.padre ?? [];
    return this.unidadesService
      .unidadesActivas()
      .filter((u) => permitidos.includes(u.tipo))
      .map((u) => ({ valor: u.nombre, etiqueta: u.nombre, detalle: this.tiposUnidadService.nombreTipo(u.tipo) }));
  });
  protected readonly sugerido = computed(() =>
    this.unidadesService.sugerirCodigo(this.tipo(), { nombre: this.nombreFinal(), padre: this.necesitaPadre() ? this.padre() : undefined }),
  );
  private readonly codigoFinal = computed(() => (this.codigoTocado() ? this.codigo() : this.sugerido()).trim().toUpperCase());
  protected readonly abrevSugerida = computed(() => this.unidadesService.sugerirAbreviatura(this.tipo(), this.nombreFinal()));
  private readonly abrevFinal = computed(() => (this.abrevTocada() ? this.abreviatura() : this.abrevSugerida()).trim().toUpperCase());
  protected readonly abrevRepetida = computed(() => {
    const a = this.abrevFinal();
    return a ? (this.unidadesService.unidades().find((u) => u.abreviatura === a)?.nombre ?? '') : '';
  });
  protected readonly repetido = computed(() => {
    const c = this.codigoFinal();
    return c ? (this.unidadesService.unidades().find((u) => u.codigo === c)?.nombre ?? '') : '';
  });
  protected readonly errores = computed(() => {
    const e: { nombre?: string; padre?: string; codigo?: string; abreviatura?: string } = {};
    const n = this.nombreFinal();
    if (n.length < 3) e.nombre = 'Escribe el nombre de la unidad.';
    else if (this.unidadesService.unidades().some((u) => u.nombre.toLowerCase() === n.toLowerCase()))
      e.nombre = 'Ya existe una unidad con ese nombre.';
    if (this.necesitaPadre() && !this.padre()) e.padre = 'Elige de qué unidad depende.';
    const c = this.codigoFinal();
    if (!c) e.codigo = 'Escribe el código.';
    else if (this.repetido()) e.codigo = 'Ese código ya lo usa otra unidad.';
    const a = this.abrevFinal();
    if (!a) e.abreviatura = 'Escribe la abreviatura.';
    else if (!/^[A-Z0-9-]{2,12}$/.test(a)) e.abreviatura = 'Usa de 2 a 12 letras, números o guiones.';
    else if (this.abrevRepetida()) e.abreviatura = 'Ya la usa otra unidad.';
    return e;
  });
  protected readonly existente = computed(() => {
    const n = this.nombreFinal().toLowerCase();
    return n ? this.unidadesService.unidades().find((u) => u.nombre.toLowerCase() === n) : undefined;
  });
  protected readonly pendiente = computed(() =>
    queFalta(
      [
        !this.nombreFinal() && 'el nombre',
        this.necesitaPadre() && !this.padre() && 'de qué unidad depende',
        !this.abrevFinal() && 'la abreviatura',
        !this.codigoFinal() && 'el código',
      ],
      Object.keys(this.errores()).length > 0,
    ),
  );

  ngOnInit(): void {
    const t = this.texto().trim();
    const l = t.toLowerCase();
    const tipo: Unidad['tipo'] =
      l.startsWith('cgc') || l.startsWith('comit')
        ? 'cgc'
        : l.startsWith('empresa') || l.includes('ruc')
          ? 'empresa'
          : l.startsWith('sede') || l.startsWith('oficina')
            ? 'oficina'
            : 'ut';
    this.cambiarTipo(tipo);
    const sinPrefijo = t.replace(/^(ut|cgc|sede central\s*·?|oficina)\s+/i, '');
    this.nombre.set(sinPrefijo || t);
    const reg = DEPARTAMENTOS.find((r) => r.toLowerCase() === sinPrefijo.toLowerCase());
    if (reg) this.region.set(reg);
  }

  ngAfterViewInit(): void {
    setTimeout(() => (this.el.nativeElement.querySelector('#ur-nombre') as HTMLInputElement | null)?.focus(), 60);
  }

  protected cambiarTipo(t: Unidad['tipo']): void {
    this.tipo.set(t);
    const permitidos = this.tiposUnidadService.tipoUnidad(t)?.padre ?? [];
    const actual = this.unidadesService.unidad(this.padre());
    if (!actual || !permitidos.includes(actual.tipo)) this.padre.set('');
    if (!this.padre() && this.padres().length === 1) this.padre.set(this.padres()[0].valor);
  }

  protected escribirCodigo(v: string): void {
    this.codigo.set(v);
    this.codigoTocado.set(!!v.trim());
  }

  protected escribirAbrev(v: string): void {
    this.abreviatura.set(v);
    this.abrevTocada.set(!!v.trim());
  }

  protected usarExistente(nombre: string): void {
    this.interfazService.avisar(`Elegiste ${nombre}, que ya existía.`, 'ok');
    this.creada.emit(nombre);
  }

  protected crear(): void {
    this.intento.set(true);
    if (Object.keys(this.errores()).length) return;
    let u: Unidad;
    try {
      u = this.unidadesService.guardarUnidad(
        {
          nombre: this.nombreFinal(),
          abreviatura: this.abrevFinal(),
          tipo: this.tipo(),
          padre: this.necesitaPadre() ? this.padre() : undefined,
          codigo: this.codigoFinal(),
          region: this.region() || undefined,
          provincia: this.provincia() || undefined,
          distrito: this.distrito() || undefined,
        },
        this.vigilanteService.actor()!,
      );
    } catch (e) {
      return this.interfazService.avisar(e instanceof Error ? e.message : 'No se pudo crear la unidad.', 'peligro');
    }
    this.interfazService.avisar(`Unidad ${u.nombre} creada y elegida.`, 'ok');
    this.creada.emit(u.nombre);
  }
}

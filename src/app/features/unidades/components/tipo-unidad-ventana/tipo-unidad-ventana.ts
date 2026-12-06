import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Icono } from '@shared/ui/icono/icono';
import { TipoUnidad, TipoUnidadDef } from '../../models/tipo-unidad.model';
import { TiposUnidadService } from '../../services/tipos-unidad.service';
import { queFalta } from '../../utils/formulario-unidad.util';

const ICONOS_TIPO = ['edificio', 'inicio', 'ubicacion', 'usuarios', 'capas', 'servidor', 'red', 'documento'];

const SIN_SIGLA = ['de', 'del', 'la', 'las', 'los', 'y', 'e', 'el', 'para'];

@Component({
  selector: 'app-tipo-unidad-ventana',
  imports: [FormsModule, Icono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'cancelar.emit()' },
  templateUrl: './tipo-unidad-ventana.html',
})
export class TipoUnidadVentana implements AfterViewInit {
  private readonly tiposUnidadService = inject(TiposUnidadService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly interfazService = inject(InterfazService);
  private readonly el = inject(ElementRef<HTMLElement>);

  readonly tipo = input<TipoUnidad>();
  readonly guardado = output<TipoUnidadDef>();
  readonly cancelar = output<void>();

  protected readonly ICONOS = ICONOS_TIPO;
  protected readonly previo = computed(() => (this.tipo() ? this.tiposUnidadService.tipoUnidad(this.tipo()!) : undefined));
  protected readonly nombre = linkedSignal(() => this.previo()?.nombre ?? '');
  protected readonly descripcion = linkedSignal(() => this.previo()?.descripcion ?? '');
  protected readonly depende = linkedSignal(() => !!this.previo()?.padre.length);
  protected readonly padres = linkedSignal<TipoUnidad[]>(() => [...(this.previo()?.padre ?? [])]);
  protected readonly externos = linkedSignal(() => this.previo()?.externos ?? false);
  protected readonly icono = linkedSignal(() => this.previo()?.icono ?? 'edificio');
  protected readonly codigo = linkedSignal(() => this.previo()?.codigo ?? '');
  protected readonly codigoTocado = linkedSignal(() => !!this.previo());
  protected readonly intento = signal(false);
  protected readonly opcionesPadre = computed(() => this.tiposUnidadService.tiposUnidad().filter((t) => t.id !== this.tipo()));
  private readonly codigosUsados = computed(
    () =>
      new Set(
        this.tiposUnidadService
          .tiposUnidad()
          .filter((t) => t.id !== this.tipo())
          .map((t) => t.codigo),
      ),
  );
  protected readonly sugerido = computed(() => {
    const palabras = this.nombre()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .split(/[^A-Za-z0-9]+/)
      .filter((w) => w && !SIN_SIGLA.includes(w.toLowerCase()));
    const base = (
      palabras.length > 1
        ? palabras
            .map((w) => w[0])
            .join('')
            .slice(0, 3)
        : (palabras[0] ?? '').slice(0, 3)
    ).toUpperCase();
    if (!base) return '';
    let c = base;
    for (let n = 2; this.codigosUsados().has(c); n++) c = `${base.slice(0, 4)}${n}`;
    return c;
  });
  protected readonly codigoFinal = computed(() => (this.codigoTocado() ? this.codigo() : this.sugerido()).trim().toUpperCase());
  protected readonly errores = computed(() => {
    const e: { nombre?: string; padre?: string; codigo?: string } = {};
    const n = this.nombre().trim().toLowerCase();
    if (n.length < 3) e.nombre = 'Escribe el nombre del tipo.';
    else if (this.tiposUnidadService.tiposUnidad().some((t) => t.id !== this.tipo() && t.nombre.toLowerCase() === n))
      e.nombre = 'Ya existe un tipo con ese nombre.';
    if (this.depende() && !this.padres().length) e.padre = 'Elige de qué tipo de unidad depende.';
    const c = this.codigoFinal();
    if (!/^[A-Z0-9]{2,5}$/.test(c)) e.codigo = 'Usa de 2 a 5 letras o números.';
    else if (this.codigosUsados().has(c)) e.codigo = 'Ese inicio de código ya lo usa otro tipo.';
    return e;
  });
  protected readonly pendiente = computed(() =>
    queFalta(
      [this.nombre().trim().length < 3 && 'el nombre', !this.codigoFinal() && 'el inicio del código'],
      Object.keys(this.errores()).length > 0,
    ),
  );

  ngAfterViewInit(): void {
    setTimeout(() => (this.el.nativeElement.querySelector('#tu-nombre') as HTMLInputElement | null)?.focus(), 60);
  }

  protected alternarPadre(id: TipoUnidad): void {
    this.padres.update((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  }

  protected escribirCodigo(v: string): void {
    this.codigo.set(v);
    this.codigoTocado.set(!!v.trim());
  }

  protected guardar(): void {
    this.intento.set(true);
    if (Object.keys(this.errores()).length) return;
    let t: TipoUnidadDef;
    try {
      t = this.tiposUnidadService.guardarTipoUnidad(
        {
          id: this.previo()?.id,
          nombre: this.nombre(),
          descripcion: this.descripcion(),
          padre: this.depende() ? this.padres() : [],
          icono: this.icono(),
          codigo: this.codigoFinal(),
          externos: this.externos(),
        },
        this.vigilanteService.actor()!,
      );
    } catch (e) {
      return this.interfazService.avisar(e instanceof Error ? e.message : 'No se pudo guardar.', 'peligro');
    }
    this.interfazService.avisar(this.previo() ? `Tipo ${t.nombre} actualizado.` : `Tipo ${t.nombre} creado.`, 'ok');
    this.guardado.emit(t);
  }
}

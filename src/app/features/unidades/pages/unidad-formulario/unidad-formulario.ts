import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { fecha } from '@core/tiempo/fechas.util';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { TipoUnidadVentana } from '../../components/tipo-unidad-ventana/tipo-unidad-ventana';
import { Ubicacion } from '../../components/ubicacion/ubicacion';
import { EJEMPLO, PREFIJO_NOMBRE } from '../../data/formulario-unidad.data';
import { MIGA_UNIDADES } from '../../data/migas.data';
import { BorradorUnidad } from '../../models/borrador-unidad.model';
import { TipoUnidad, TipoUnidadDef } from '../../models/tipo-unidad.model';
import { Unidad } from '../../models/unidad.model';
import { TiposUnidadService } from '../../services/tipos-unidad.service';
import { UnidadesService } from '../../services/unidades.service';
import { conPrefijo, queFalta } from '../../utils/formulario-unidad.util';
import { ubicacionTexto } from '../../utils/ubigeo.util';

@Component({
  selector: 'app-unidad-formulario',
  imports: [Encabezado, Icono, FormsModule, Selector, RouterLink, TipoUnidadVentana, Ubicacion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './unidad-formulario.html',
})
export class UnidadFormulario implements OnInit {
  private readonly tiposUnidadService = inject(TiposUnidadService);
  private readonly unidadesService = inject(UnidadesService);
  private readonly accionesService = inject(AccionesService);
  private readonly refsService = inject(RefsService);
  private readonly borradoresService = inject(BorradoresService);
  private readonly router = inject(Router);
  private readonly interfazService = inject(InterfazService);

  readonly ref = input<string>();

  protected readonly tipos = this.tiposUnidadService.tiposUnidad;
  protected readonly fecha = fecha;
  protected readonly nombreTipo = (t: TipoUnidad) => this.tiposUnidadService.nombreTipo(t);
  protected readonly ventanaTipo = signal(false);
  protected readonly previa = computed(() => {
    const id = this.refsService.resolver('unidad', this.ref());
    return id ? this.unidadesService.unidadPorId(id) : undefined;
  });
  protected readonly uso = computed(() => (this.previa() ? this.unidadesService.usoDe(this.previa()!.nombre) : null));
  protected readonly enUso = computed(() => {
    const u = this.uso();
    return !!u && (u.personas > 0 || u.accesos > 0 || u.organizadores.length > 0 || u.hijas > 0);
  });
  protected readonly tipo = signal<Unidad['tipo']>('ut');
  protected readonly padre = signal('');
  protected readonly region = signal('');
  protected readonly provincia = signal('');
  protected readonly distrito = signal('');
  protected readonly ubicacion = computed(() =>
    ubicacionTexto({ region: this.region(), provincia: this.provincia(), distrito: this.distrito() }),
  );
  protected readonly nombre = signal('');
  protected readonly codigo = signal('');
  protected readonly codigoTocado = signal(false);
  protected readonly abreviatura = signal('');
  protected readonly abrevTocada = signal(false);
  protected readonly intento = signal(false);
  protected readonly necesitaPadre = computed(() => (this.tiposUnidadService.tipoUnidad(this.tipo())?.padre.length ?? 0) > 0);
  protected readonly externa = computed(() => this.tiposUnidadService.esExterna(this.tipo()));
  protected readonly padresTexto = computed(() =>
    (this.tiposUnidadService.tipoUnidad(this.tipo())?.padre ?? []).map((t) => this.tiposUnidadService.nombreTipo(t)).join(' o '),
  );
  protected readonly prefijo = computed(() => PREFIJO_NOMBRE[this.tipo()] ?? '');
  protected readonly ejemplo = computed(() => EJEMPLO[this.tipo()] ?? 'Nombre de la unidad');
  protected readonly padres = computed<OpcionSelector[]>(() => {
    const permitidos = this.tiposUnidadService.tipoUnidad(this.tipo())?.padre ?? [];
    return this.unidadesService
      .unidadesActivas()
      .filter((u) => permitidos.includes(u.tipo) && u.id !== this.previa()?.id)
      .map((u) => ({ valor: u.nombre, etiqueta: u.nombre, detalle: `${u.codigo} · ${this.tiposUnidadService.nombreTipo(u.tipo)}` }));
  });
  private readonly nombreFinal = computed(() => conPrefijo(this.nombre(), this.prefijo()));
  protected readonly camino = computed(() => {
    const l: string[] = [];
    let p = this.necesitaPadre() ? this.padre() : '';
    while (p && l.length < 4) {
      l.unshift(p);
      p = this.unidadesService.unidad(p)?.padre ?? '';
    }
    return [...l, this.nombreFinal() || 'Nueva unidad'];
  });
  protected readonly errores = computed(() => {
    const e: { nombre?: string; padre?: string; codigo?: string; abreviatura?: string } = {};
    const n = this.nombreFinal();
    if (n.length < 3) e.nombre = 'Escribe el nombre de la unidad.';
    else if (this.unidadesService.unidades().some((u) => u.id !== this.previa()?.id && u.nombre.toLowerCase() === n.toLowerCase()))
      e.nombre = 'Ya existe una unidad con ese nombre.';
    const a = this.abrevFinal();
    if (!a) e.abreviatura = 'Escribe la abreviatura.';
    else if (!/^[A-Z0-9-]{2,12}$/.test(a)) e.abreviatura = 'Usa de 2 a 12 letras, números o guiones.';
    else if (this.abrevRepetida()) e.abreviatura = 'Esa abreviatura ya la usa otra unidad.';
    if (this.necesitaPadre() && !this.padre()) e.padre = 'Elige de qué unidad depende.';
    const c = this.codigoFinal();
    if (!c) e.codigo = 'Escribe el código.';
    else if (this.repetido()) e.codigo = 'Ese código ya lo usa otra unidad.';
    return e;
  });
  protected readonly nombreRepetido = computed(() => {
    const n = this.nombreFinal().toLowerCase();
    return n && !this.enUso()
      ? this.unidadesService.unidades().find((u) => u.id !== this.previa()?.id && u.nombre.toLowerCase() === n)
      : undefined;
  });
  protected readonly pendiente = computed(() =>
    queFalta(
      [
        !this.nombreFinal() && 'el nombre',
        !this.abrevFinal() && 'la abreviatura',
        !this.codigoFinal() && 'el código',
        this.necesitaPadre() && !this.padre() && 'de qué unidad depende',
      ],
      Object.keys(this.errores()).length > 0,
    ),
  );
  protected readonly sugerido = computed(() =>
    this.unidadesService.sugerirCodigo(this.tipo(), {
      nombre: this.nombreFinal(),
      padre: this.necesitaPadre() ? this.padre() : undefined,
      excluirId: this.previa()?.id,
    }),
  );
  protected readonly abrevSugerida = computed(() =>
    this.unidadesService.sugerirAbreviatura(this.tipo(), this.nombreFinal(), this.previa()?.id),
  );
  protected readonly abrevFinal = computed(() => (this.abrevTocada() ? this.abreviatura() : this.abrevSugerida()).trim().toUpperCase());
  protected readonly abrevRepetida = computed(() => {
    const a = this.abrevFinal();
    return a ? (this.unidadesService.unidades().find((u) => u.id !== this.previa()?.id && u.abreviatura === a)?.nombre ?? '') : '';
  });
  protected readonly codigoFinal = computed(() => (this.codigoTocado() ? this.codigo() : this.sugerido()).trim().toUpperCase());
  protected readonly repetido = computed(() => {
    const c = this.codigoFinal();
    return c ? (this.unidadesService.unidades().find((u) => u.id !== this.previa()?.id && u.codigo === c)?.nombre ?? '') : '';
  });

  ngOnInit(): void {
    const u = this.previa();
    if (this.ref() && !u) return this.refsService.rechazar(this.ref(), null);
    if (u) {
      this.tipo.set(u.tipo);
      this.padre.set(u.padre ?? '');
      this.region.set(u.region ?? '');
      this.provincia.set(u.provincia ?? '');
      this.distrito.set(u.distrito ?? '');
      const p = this.prefijo();
      this.nombre.set(p && u.nombre.startsWith(p) ? u.nombre.slice(p.length) : u.nombre);
      this.codigo.set(u.codigo);
      this.codigoTocado.set(true);
      this.abreviatura.set(u.abreviatura ?? '');
      this.abrevTocada.set(!!u.abreviatura);
    } else this.cambiarTipo(this.tipo());
    this.interfazService.fijar(u ? `Editar ${u.nombre}` : 'Nueva unidad', [MIGA_ADMIN, MIGA_UNIDADES, { t: u ? u.nombre : 'Nueva' }]);
  }

  protected icono(t: Unidad['tipo']): string {
    return this.tiposUnidadService.tipoUnidad(t)?.icono ?? 'edificio';
  }

  protected dependencia(t: TipoUnidadDef): string {
    return t.padre.length
      ? `Depende de: ${t.padre.map((t) => this.tiposUnidadService.nombreTipo(t)).join(' o ')}`
      : 'No depende de otra unidad';
  }

  protected refDe(id: string): string {
    return this.refsService.de('unidad', id);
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

  protected alCrearTipo(t: TipoUnidadDef): void {
    this.ventanaTipo.set(false);
    this.cambiarTipo(t.id);
  }

  protected continuar(): void {
    this.intento.set(true);
    if (Object.keys(this.errores()).length) return;
    const b: BorradorUnidad = {
      id: this.previa()?.id,
      nombre: this.enUso() ? this.previa()!.nombre : this.nombreFinal(),
      abreviatura: this.abrevFinal(),
      tipo: this.enUso() ? this.previa()!.tipo : this.tipo(),
      padre: this.necesitaPadre() ? this.padre() : undefined,
      codigo: this.codigoFinal(),
      region: this.region() || undefined,
      provincia: this.provincia() || undefined,
      distrito: this.distrito() || undefined,
    };
    const id = this.borradoresService.guardar('unidad', b);
    void this.router.navigateByUrl(this.accionesService.url('guardar-unidad', id));
  }
}

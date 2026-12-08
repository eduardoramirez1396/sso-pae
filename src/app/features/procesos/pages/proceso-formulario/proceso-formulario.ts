import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { UsoCategoriasService } from '@features/categorias/services/uso-categorias.service';
import { Regla } from '@features/reglas/models/regla.model';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { CampoSustento } from '@features/normas/components/campo-sustento/campo-sustento';
import { ElegirIcono } from '@shared/ui/elegir-icono/elegir-icono';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { Selector } from '@shared/ui/selector/selector';
import { textoCatalogo } from '@shared/utils/texto.util';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { MINIMO_MOTIVO } from '@shared/utils/motivo.util';
import { ICONOS_PROCESO } from '../../data/iconos-proceso.data';
import { DatosProceso } from '../../models/proceso.model';
import { ProcesosService } from '../../services/procesos.service';

const VACIO: DatosProceso = { nombre: '', descripcion: '', icono: 'capas', dueno: '', sistemas: [], sustento: '', categorias: [] };

const LISTA = new Intl.ListFormat('es');
const conCategoria = (r: Regla, c: string) => r.versiones.some((v) => v.contenido.categoria === c);

// Crear y editar un proceso, siempre en su propia pantalla.
@Component({
  selector: 'app-proceso-formulario',
  imports: [CampoSustento, ElegirIcono, Encabezado, Icono, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './proceso-formulario.html',
})
export class ProcesoFormulario {
  private readonly procesosService = inject(ProcesosService);
  private readonly reglasService = inject(ReglasService);
  protected readonly catalogosService = inject(CatalogosService);
  protected readonly usoCategoriasService = inject(UsoCategoriasService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  // Sin código, es un proceso nuevo.
  readonly proceso = input('');

  protected readonly ICONOS = ICONOS_PROCESO;
  protected readonly actual = computed(() => this.procesosService.proceso(this.proceso()));
  protected readonly d = linkedSignal<DatosProceso>(() => {
    const p = this.actual();
    return p ? { ...p, categorias: this.reglasService.categorias(p.codigo) } : VACIO;
  });
  // Las que ya usan sus reglas no se quitan.
  private readonly categoriasFijas = computed(() =>
    this.reglasService
      .categorias(this.proceso())
      .filter((c) => this.reglasService.deProceso(this.proceso()).some((r) => conCategoria(r, c))),
  );
  protected readonly avisoCategorias = computed(() => {
    const l = this.categoriasFijas().filter((c) => this.porQuitar().includes(c));
    return l.length ? `${LISTA.format(l)} no se quita porque la usan sus reglas.` : '';
  });
  private readonly porQuitar = signal<string[]>([]);
  protected readonly tocado = signal(false);
  protected readonly error = computed(() => this.procesosService.errorNombre(this.d().nombre, this.proceso()));
  protected readonly codigo = computed(() => this.proceso() || (this.error() ? '' : this.procesosService.codigoPara(this.d().nombre)));
  protected readonly volver = computed(() => (this.proceso() ? ['/procesos', this.proceso()] : ['/procesos']));
  protected readonly cambio = computed(() => {
    const p = this.actual();
    return !p || JSON.stringify(this.d()) !== JSON.stringify({ ...p, categorias: this.reglasService.categorias(p.codigo) });
  });
  protected readonly listo = computed(() => !this.error() && this.cambio());

  protected readonly motivo = signal('');
  protected readonly cambiandoEstado = signal(false);
  protected readonly motivoListo = computed(() => this.motivo().trim().length >= MINIMO_MOTIVO);
  protected readonly activas = computed(() => this.reglasService.deProceso(this.proceso()).filter((r) => r.activa).length);

  constructor() {
    effect(() => {
      const p = this.actual();
      if (this.proceso() && !p) return void this.router.navigate(['/procesos'], { replaceUrl: true });
      this.interfazService.fijar(
        p ? `Editar ${p.nombre}` : 'Nuevo proceso',
        p
          ? [{ t: 'Procesos', url: '/procesos' }, { t: p.nombre, url: `/procesos/${p.codigo}` }, { t: 'Editar' }]
          : [{ t: 'Procesos', url: '/procesos' }, { t: 'Nuevo proceso' }],
      );
    });
  }

  protected poner(c: Partial<DatosProceso>): void {
    this.d.update((d) => ({ ...d, ...c }));
  }

  protected elegirCategorias(elegidas: string[]): void {
    const l = elegidas.map(textoCatalogo);
    this.porQuitar.set(this.d().categorias.filter((c) => !l.includes(c)));
    this.poner({ categorias: [...this.categoriasFijas(), ...l.filter((c) => !this.categoriasFijas().includes(c))] });
  }

  protected guardar(): void {
    this.tocado.set(true);
    if (!this.listo()) return;
    const { nombre, descripcion, icono, dueno, sistemas, sustento, categorias } = this.d();
    const d = { nombre, descripcion, icono, dueno, sistemas, sustento, categorias };
    this.intentar(() => {
      const p = this.actual();
      if (p) this.procesosService.cambiar(p.codigo, d);
      const codigo = p?.codigo ?? this.procesosService.crear(d).codigo;
      this.interfazService.avisar(p ? 'Se guardó el proceso.' : 'Se creó el proceso. Ahora agrega su primera regla.');
      void this.router.navigate(['/procesos', codigo], { replaceUrl: true });
    });
  }

  protected cambiarEstado(): void {
    const p = this.actual();
    if (!p || !this.motivoListo()) return;
    this.intentar(() => {
      this.procesosService.cambiarEstado(p.codigo, !p.activo, this.motivo(), this.activas());
      this.interfazService.avisar(p.activo ? 'Se desactivó el proceso.' : 'Se activó el proceso.');
      void this.router.navigate(['/procesos', p.codigo], { replaceUrl: true });
    });
  }

  private intentar(fn: () => void): void {
    try {
      fn();
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}

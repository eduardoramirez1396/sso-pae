import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { Regla } from '@features/reglas/models/regla.model';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { CampoSustento } from '@features/sustentos/components/campo-sustento/campo-sustento';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { Selector } from '@shared/ui/selector/selector';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { MINIMO_MOTIVO } from '@shared/utils/motivo.util';
import { textoCatalogo } from '@shared/utils/texto.util';
import { CategoriasProceso } from '../../components/categorias-proceso/categorias-proceso';
import { ICONOS_PROCESO } from '../../data/iconos-proceso.data';
import { DatosProceso } from '../../models/proceso.model';
import { ProcesosService } from '../../services/procesos.service';
import { CategoriaEditada, categoriasListas, errorCategoria } from '../../utils/categorias.util';

const VACIO: DatosProceso = { nombre: '', descripcion: '', icono: 'capas', dueno: '', sistemas: [], sustento: '', categorias: [] };

// Crear y editar un proceso, siempre en su propia pantalla.
@Component({
  selector: 'app-proceso-formulario',
  imports: [CampoSustento, CategoriasProceso, Encabezado, Icono, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './proceso-formulario.html',
})
export class ProcesoFormulario {
  private readonly procesosService = inject(ProcesosService);
  private readonly reglasService = inject(ReglasService);
  protected readonly catalogosService = inject(CatalogosService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  // Sin código, es un proceso nuevo.
  readonly proceso = input('');

  protected readonly ICONOS = ICONOS_PROCESO;
  protected readonly actual = computed(() => this.procesosService.proceso(this.proceso()));
  protected readonly d = linkedSignal<DatosProceso>(() => {
    const p = this.actual();
    return p ? { ...p } : VACIO;
  });
  protected readonly usosCategoria = computed(() => {
    const reglas = this.reglasService.deProceso(this.proceso());
    const usa = (r: Regla, c: string) => r.versiones.some((v) => v.contenido.categoria === c);
    const todas = this.reglasService.categorias(this.proceso());
    return Object.fromEntries(todas.map((c) => [c, reglas.filter((r) => usa(r, c)).map((r) => r.codigo)]));
  });
  protected readonly categorias = linkedSignal<CategoriaEditada[]>(() =>
    this.reglasService.categorias(this.proceso()).map((nombre) => ({ de: nombre, nombre })),
  );
  private readonly categoriasMal = computed(() => this.categorias().some((_, k, l) => !!errorCategoria(l, k)));
  private readonly categoriasDistintas = computed(() => {
    const l = this.categorias().filter((c) => c.de || c.nombre.trim());
    return l.length !== this.reglasService.categorias(this.proceso()).length || l.some((c) => c.de !== textoCatalogo(c.nombre));
  });
  protected readonly tocado = signal(false);
  protected readonly error = computed(() => this.procesosService.errorNombre(this.d().nombre, this.proceso()));
  protected readonly codigo = computed(() => this.proceso() || (this.error() ? '' : this.procesosService.codigoPara(this.d().nombre)));
  protected readonly volver = computed(() => (this.proceso() ? ['/procesos', this.proceso()] : ['/procesos']));
  protected readonly cambio = computed(
    () => !this.actual() || this.categoriasDistintas() || JSON.stringify(this.d()) !== JSON.stringify({ ...this.actual() }),
  );
  protected readonly listo = computed(() => !this.error() && !this.categoriasMal() && this.cambio());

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

  protected guardar(): void {
    this.tocado.set(true);
    if (!this.listo()) return;
    const { nombre, descripcion, icono, dueno, sistemas, sustento } = this.d();
    const d = { nombre, descripcion, icono, dueno, sistemas, sustento, categorias: categoriasListas(this.categorias()) };
    this.intentar(() => {
      const p = this.actual();
      if (p) {
        // Sus reglas pasan al nombre nuevo.
        const nombres = this.categorias().flatMap((c) => (c.de ? [[c.de, textoCatalogo(c.nombre)] as const] : []));
        this.reglasService.renombrarCategorias(p.codigo, new Map(nombres));
        this.procesosService.cambiar(p.codigo, d);
      }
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

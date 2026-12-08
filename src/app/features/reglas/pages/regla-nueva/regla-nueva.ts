import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { AMBITO_NACIONAL } from '@features/catalogos/data/ambito.data';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { UsoCategoriasService } from '@features/categorias/services/uso-categorias.service';
import { ProcesosService } from '@features/procesos/services/procesos.service';
import { CampoSustento } from '@features/normas/components/campo-sustento/campo-sustento';
import { CampoFecha } from '@shared/ui/campo-fecha/campo-fecha';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionesTarjeta } from '@shared/ui/opciones-tarjeta/opciones-tarjeta';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { CampoProposito } from '../../components/campo-proposito/campo-proposito';
import { RespuestaRegla } from '../../components/respuesta-regla/respuesta-regla';
import { TIPOS_REGLA } from '../../data/tipos-regla.data';
import { DefinicionDato } from '../../models/dato.model';
import { IdeaRegla } from '../../models/idea.model';
import { TipoRegla } from '../../models/regla.model';
import { NuevaRegla, ReglasService } from '../../services/reglas.service';
import { ideasPara } from '../../utils/ideas.util';
import { errorDefinicion, puedeCalcularse } from '../../utils/revisar.util';
import { ultima } from '../../utils/version.util';

type Ficha = Omit<NuevaRegla, 'tipo' | 'salida' | 'copiaDe'>;

@Component({
  selector: 'app-regla-nueva',
  imports: [CampoFecha, CampoProposito, CampoSustento, Encabezado, Icono, OpcionesTarjeta, RespuestaRegla, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './regla-nueva.html',
})
export class ReglaNueva {
  protected readonly reglasService = inject(ReglasService);
  private readonly procesosService = inject(ProcesosService);
  private readonly usoCategoriasService = inject(UsoCategoriasService);
  protected readonly catalogosService = inject(CatalogosService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly proceso = input.required<string>();

  protected readonly TIPOS = TIPOS_REGLA;
  protected readonly ejemplo = computed(() => `Por ejemplo, ${TIPOS_REGLA.find((t) => t.id === this.tipo())!.responde}`);
  // Empieza con lo que ya dice el proceso.
  protected readonly ficha = linkedSignal<Ficha>(() => {
    const p = this.procesosService.proceso(this.proceso());
    return {
      nombre: '',
      descripcion: '',
      categoria: '',
      sistemas: p?.sistemas ?? [],
      dueno: p?.dueno ?? '',
      sustento: p?.sustento ?? '',
      ambito: AMBITO_NACIONAL,
      desde: '',
      hasta: '',
    };
  });
  protected readonly tipo = signal<TipoRegla>('tabla');
  protected readonly salida = signal<DefinicionDato>({ nombre: '', tipo: 'lista', opciones: [] });
  protected readonly copiaDe = signal('');

  protected readonly tema = computed(() => [this.ficha().nombre, this.ficha().descripcion, this.ficha().categoria].join(' '));
  protected readonly categorias = computed(() => this.usoCategoriasService.opciones(this.proceso()));
  protected readonly copiables = computed<OpcionSelector[]>(() =>
    this.reglasService.lista().map((r) => ({
      valor: r.codigo,
      etiqueta: ultima(r).contenido.nombre,
      detalle: r.codigo,
      grupo: this.procesosService.proceso(r.proceso)?.nombre,
    })),
  );
  protected readonly errorNombre = computed(() => this.reglasService.errorNombre(this.ficha().nombre, this.proceso()));
  protected readonly errorSalida = computed(() => errorDefinicion(this.salida()));
  protected readonly errorHasta = computed(() => {
    const { desde, hasta } = this.ficha();
    return desde && hasta && hasta < desde ? 'Debe ser después del inicio.' : '';
  });
  protected readonly lista = computed(
    () => !this.errorNombre() && !this.errorSalida() && !this.errorHasta() && this.ficha().sistemas.length > 0,
  );

  constructor() {
    effect(() => {
      const p = this.procesosService.proceso(this.proceso());
      if (!p?.activo) return void this.router.navigate(['/procesos'], { replaceUrl: true });
      this.interfazService.fijar('Nueva regla', [
        { t: 'Procesos', url: '/procesos' },
        { t: p.nombre, url: `/procesos/${p.codigo}` },
        { t: 'Nueva regla' },
      ]);
    });
  }

  protected poner(c: Partial<Ficha>): void {
    this.ficha.update((f) => ({ ...f, ...c }));
  }

  // Si lo demás salió de una idea, sigue al nombre mientras se escribe.
  protected nombrar(nombre: string): void {
    const antes = this.ficha().nombre.trim();
    const idea = antes && ideasPara(antes).find((i) => i.para === this.ficha().descripcion);
    const para = idea && ideasPara(nombre).find((i) => i.tipo === idea.tipo)?.para;
    this.poner({ nombre, ...(para ? { descripcion: para } : {}) });
    if (antes && this.salida().nombre === antes) this.salida.update((s) => ({ ...s, nombre: nombre.trim().slice(0, 50) }));
  }

  protected usarIdea(i: IdeaRegla): void {
    if (i.nombre) this.poner({ nombre: i.nombre });
    const propia = this.salida();
    const intacta = !propia.nombre || propia.nombre === this.deIdea;
    this.elegirTipo(i.tipo);
    if (!intacta) return;
    const nombre = this.ficha().nombre.trim().slice(0, 50);
    this.salida.set(structuredClone(i.salida) ?? { ...this.salida(), nombre });
    this.deIdea = this.salida().nombre;
  }
  private deIdea = '';

  // Trae las condiciones y fórmulas de la otra regla, listas para cambiarlas.
  protected copiar(codigo: string): void {
    this.copiaDe.set(codigo);
    const r = this.reglasService.regla(codigo);
    if (!r) return;
    const c = ultima(r).contenido;
    this.tipo.set(c.tipo);
    this.salida.set(structuredClone(c.salida));
    this.poner({ descripcion: this.ficha().descripcion || c.descripcion, sistemas: c.sistemas });
  }

  // La lista que había antes de elegir Se calcula, por si se regresa.
  private sinCalcular: DefinicionDato | null = null;

  protected elegirTipo(t: TipoRegla): void {
    const calculaba = this.tipo() === 'formula';
    if (t === this.tipo()) return;
    this.tipo.set(t);
    this.copiaDe.set('');
    const s = this.salida();
    if (t === 'formula') this.sinCalcular = puedeCalcularse(s) ? null : s;
    else if (calculaba && this.sinCalcular) return this.salida.set({ ...this.sinCalcular, nombre: s.nombre });
    // Una lista para decidir y un número para calcular: solo se sugiere si aún no se llenó.
    if (t === 'formula' && !puedeCalcularse(s)) this.salida.set({ nombre: s.nombre, tipo: 'numero' });
    else if (!s.opciones?.length && !s.unidad && !s.nombre)
      this.salida.set(t === 'tabla' ? { nombre: '', tipo: 'lista', opciones: [] } : { nombre: '', tipo: 'numero' });
  }

  protected crear(): void {
    if (!this.lista()) return;
    try {
      const r = this.reglasService.crear(this.proceso(), {
        ...this.ficha(),
        tipo: this.tipo(),
        salida: this.salida(),
        ...(this.copiaDe() ? { copiaDe: this.copiaDe() } : {}),
      });
      this.interfazService.avisar('Se creó la regla.');
      void this.router.navigate(['/reglas', r.codigo], { replaceUrl: true });
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}

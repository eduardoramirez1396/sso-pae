import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { TIPOS_REGLA } from '@features/reglas/data/tipos-regla.data';
import { TipoRegla } from '@features/reglas/models/regla.model';
import { AccionesReglaService } from '@features/reglas/services/acciones-regla.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { ultima } from '@features/reglas/utils/version.util';
import { alcanceDe } from '@features/situaciones/data/alcances.data';
import { SituacionesService } from '@features/situaciones/services/situaciones.service';
import { Icono } from '@shared/ui/icono/icono';
import { PiezaJalada, Soltada } from '@shared/ui/jalar/jalar.model';
import { JalarService } from '@shared/ui/jalar/jalar.service';
import { seguir } from '@shared/ui/jalar/seguir.util';
import { Suelta } from '@shared/ui/jalar/suelta.directive';
import { Menu } from '@shared/ui/menu-contextual/menu.directive';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { ProcesosService } from '../../services/procesos.service';
import { ALTO, ANCHO, caben, camino, dentro, entrada, libre, MARGEN, Punto, salida, trazo } from '../../utils/lienzo.util';
import { ConexionReglas } from '../conexion-reglas/conexion-reglas';
import { ModoNodo, Nodo, NodoRegla } from '../nodo-regla/nodo-regla';
import { PaletaReglas } from '../paleta-reglas/paleta-reglas';
import { ReglaRapida } from '../regla-rapida/regla-rapida';
import { RenombrarRegla } from '../renombrar-regla/renombrar-regla';
import { LienzoStore } from './lienzo.store';

const VIAJE = 320;
const FORMULARIO = 264;

// Las reglas se conectan jalando una línea: el resultado de una entra en la otra.
@Component({
  selector: 'app-lienzo-reglas',
  imports: [ConexionReglas, Icono, Menu, NodoRegla, PaletaReglas, ReglaRapida, RenombrarRegla, Suelta],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [LienzoStore],
  host: { class: 'tarjeta flex overflow-hidden max-lg:flex-col', '(document:keydown.escape)': 'dejar()' },
  templateUrl: './lienzo-reglas.html',
})
export class LienzoReglas {
  protected readonly store = inject(LienzoStore);
  private readonly reglasService = inject(ReglasService);
  private readonly procesosService = inject(ProcesosService);
  private readonly sesionService = inject(SesionService);
  private readonly interfazService = inject(InterfazService);
  private readonly jalarService = inject(JalarService);
  private readonly situacionesService = inject(SituacionesService);
  private readonly accionesService = inject(AccionesReglaService);
  private readonly router = inject(Router);

  readonly proceso = input.required<string>();

  private readonly caja = viewChild.required<ElementRef<HTMLElement>>('caja');
  private readonly plano = viewChild.required<ElementRef<HTMLElement>>('plano');
  protected readonly ANCHO = ANCHO;
  protected readonly ALTO = ALTO;
  protected readonly FORMULARIO = FORMULARIO;

  private readonly activo = computed(() => !!this.procesosService.proceso(this.proceso())?.activo);
  protected readonly edita = computed(() => this.activo() && this.sesionService.puede('REG/REG/MOD'));
  protected readonly crea = computed(() => this.edita() && this.sesionService.puede('REG/REG/REG'));
  protected readonly codigos = computed(() => this.store.nodos().map((n) => n.codigo));
  protected readonly movidas = this.store.movidas;

  protected readonly sobre = signal('');
  protected readonly sobreLinea = signal('');
  // La línea que se está jalando. Fija: se tocó el punto y falta tocar la otra regla.
  protected readonly tira = signal<{ de: string; hasta: Punto; fija: boolean; quieta?: boolean } | null>(null);
  protected readonly nueva = signal<{ tipo: TipoRegla; p: Punto; de?: string; queda: boolean } | null>(null);
  protected readonly conexion = signal('');
  protected readonly nombrando = signal('');
  protected readonly situacion = signal('');

  private readonly desde = computed(() => this.tira()?.de ?? '');
  private readonly errores = computed<Record<string, string>>(() =>
    this.desde() ? Object.fromEntries(this.codigos().map((c) => [c, this.reglasService.errorConectar(this.desde(), c)])) : {},
  );
  protected readonly destino = computed(() => {
    const t = this.tira();
    return t ? (this.codigos().find((c) => dentro(t.hasta, this.store.lugar(c), 8)) ?? '') : '';
  });
  // Por qué ahí no se puede, dicho antes de soltar.
  protected readonly aviso = computed(() => (this.destino() && this.destino() !== this.desde() ? this.errores()[this.destino()] : ''));
  private readonly cambian = computed(() => {
    if (!this.situacion()) return [];
    const directas = this.reglasService.conSituacion(this.situacion());
    return [...directas, ...this.reglasService.arrastradas(directas)].map((r) => r.codigo).filter((c) => this.codigos().includes(c));
  });
  protected readonly eligiendo = computed(() => !!this.tira()?.fija || !!this.situacion());
  protected readonly guia = computed(() => {
    const t = this.tira();
    if (t?.fija) return `¿Qué regla usa el resultado de ${this.nombre(t.de)}?`;
    if (!this.situacion()) return 'Jala el punto verde de una regla hasta la que usa su resultado. Con clic derecho hay más opciones.';
    const n = this.cambian().length;
    const cuantas = n ? `cambia ${n} ${n === 1 ? 'regla' : 'reglas'}` : 'no cambia ninguna regla';
    return `${this.situacion()} ${cuantas} de aquí. Toca otra si también debe cambiar.`;
  });

  protected readonly trazos = computed(() =>
    this.store.lineas().map((l) => {
      const [a, b] = [salida(this.store.lugar(l.de)), entrada(this.store.lugar(l.a))];
      const c = this.cambian();
      return {
        ...l,
        ...camino(
          a,
          b,
          this.codigos()
            .filter((c) => c !== l.de && c !== l.a)
            .map((c) => this.store.lugar(c)),
        ),
        fin: b,
        viva: this.conexion() === l.id || this.sobreLinea() === l.id || this.sobre() === l.de || this.sobre() === l.a,
        opaca: !!this.tira() || (!!this.situacion() && !(c.includes(l.de) && c.includes(l.a))),
      };
    }),
  );
  protected readonly trazoTira = computed(() => {
    const t = this.tira();
    if (!t) return '';
    const d = this.destino();
    return trazo(salida(this.store.lugar(t.de)), d && d !== t.de && !this.aviso() ? entrada(this.store.lugar(d)) : t.hasta);
  });
  protected readonly abierta = computed(() => this.trazos().find((l) => l.id === this.conexion()));

  // Lo que se abre encima entra siempre en lo que se está viendo.
  private readonly vista = signal({ izq: 0, ancho: 0 });
  protected alDeslizar(): void {
    this.vista.update((v) => ({ ...v, izq: this.caja().nativeElement.scrollLeft }));
  }
  protected cabe(x: number, ancho: number): number {
    const { izq, ancho: hay } = this.vista();
    return Math.max(izq + 8, Math.min(x, izq + hay - ancho - 8));
  }

  private parar = () => {};
  private cuadro = 0;

  constructor() {
    effect(() => this.store.proceso.set(this.proceso()));
    this.animarLugares();
    this.medirAncho();
    inject(DestroyRef).onDestroy(() => {
      this.parar();
      cancelAnimationFrame(this.cuadro);
    });
  }

  private medirAncho(): void {
    const ojo = new ResizeObserver(([e]) => {
      this.vista.set({ izq: this.caja().nativeElement.scrollLeft, ancho: e.contentRect.width });
      this.store.porFila.set(caben(e.contentRect.width));
    });
    afterNextRender(() => ojo.observe(this.caja().nativeElement));
    inject(DestroyRef).onDestroy(() => ojo.disconnect());
  }

  // Al conectar, cada regla camina a su nuevo lugar y se lleva sus líneas.
  private animarLugares(): void {
    let antes: Record<string, Punto> = {};
    effect(() => {
      const a = this.store.lugares();
      const de = untracked(() => this.store.paso()) ?? antes;
      antes = a;
      cancelAnimationFrame(this.cuadro);
      const cambia = Object.keys(a).some((c) => de[c] && (de[c].x !== a[c].x || de[c].y !== a[c].y));
      if (!cambia || matchMedia('(prefers-reduced-motion: reduce)').matches) return this.store.paso.set(null);
      const inicio = performance.now();
      const andar = (t: number) => {
        const k = Math.min(1, Math.max(0, (t - inicio) / VIAJE));
        const s = 1 - (1 - k) ** 3;
        if (k === 1) return this.store.paso.set(null);
        const entre = (c: string) => ({ x: de[c].x + (a[c].x - de[c].x) * s, y: de[c].y + (a[c].y - de[c].y) * s });
        this.store.paso.set(Object.fromEntries(Object.keys(a).map((c) => [c, de[c] ? entre(c) : a[c]])));
        this.cuadro = requestAnimationFrame(andar);
      };
      this.store.paso.set(Object.fromEntries(Object.keys(a).map((c) => [c, de[c] ?? a[c]])));
      this.cuadro = requestAnimationFrame(andar);
    });
  }

  private nombre(codigo: string): string {
    const r = this.reglasService.regla(codigo);
    return r ? ultima(r).contenido.nombre : codigo;
  }

  private punto(x: number, y: number): Punto {
    const r = this.plano().nativeElement.getBoundingClientRect();
    return { x: x - r.left, y: y - r.top };
  }

  protected modo(codigo: string): ModoNodo {
    if (this.tira()) {
      if (codigo === this.desde()) return '';
      if (this.errores()[codigo]) return 'noVale';
      return this.destino() === codigo ? 'encima' : 'vale';
    }
    const p = this.jalarService.pieza();
    if (p?.tipo === 'situacion') return this.errorPrever(p.id, codigo) ? 'noVale' : 'vale';
    if (this.situacion()) return this.cambian().includes(codigo) ? 'cambia' : 'apagada';
    return '';
  }

  // Con un clic también se conecta o se prevé: sirve para el teclado y el celular.
  protected textoElegir(n: Nodo): string {
    if (this.tira()?.fija) return n.codigo === this.desde() ? '' : `${n.nombre} usa ${this.nombre(this.desde())}`;
    if (!this.situacion() || this.cambianDirecto().includes(n.codigo)) return '';
    return `Prever ${this.situacion()} en ${n.nombre}`;
  }

  private readonly cambianDirecto = computed(() =>
    this.situacion() ? this.reglasService.conSituacion(this.situacion()).map((r) => r.codigo) : [],
  );

  protected bloqueo(codigo: string): string {
    return this.tira() ? (this.errores()[codigo] ?? '') : this.situacion() ? this.errorPrever(this.situacion(), codigo) : '';
  }

  protected elegirNodo(codigo: string): void {
    const t = this.tira();
    if (t) {
      this.tira.set(null);
      this.conectar(t.de, codigo);
    } else this.prever(this.situacion(), codigo);
  }

  // Mover una regla solo con el mouse: con el dedo se desliza el lienzo.
  protected moverNodo(e: PointerEvent, codigo: string): void {
    if (e.button || e.ctrlKey || e.pointerType === 'touch' || !this.edita()) return;
    const p = this.store.lugar(codigo);
    const desde = this.punto(e.clientX, e.clientY);
    this.parar = seguir(
      e,
      {
        mover: (x, y) => {
          const q = this.punto(x, y);
          this.store.movida.set({ codigo, p: { x: Math.max(4, p.x + q.x - desde.x), y: Math.max(4, p.y + q.y - desde.y) } });
        },
        soltar: () => {
          this.store.fijar(codigo, this.store.movida()!.p);
          this.store.movida.set(null);
        },
        cancelar: () => this.store.movida.set(null),
      },
      this.caja().nativeElement,
    );
  }

  protected jalarLinea(e: PointerEvent, de: string): void {
    if (e.button || e.ctrlKey) return;
    this.parar = seguir(
      e,
      {
        empezar: () => this.cerrarTodo(),
        mover: (x, y) => this.tira.set({ de, hasta: this.punto(x, y), fija: false }),
        soltar: (x, y) => this.soltarLinea(de, x, y),
        cancelar: () => this.tira.set(null),
      },
      this.caja().nativeElement,
    );
  }

  private soltarLinea(de: string, x: number, y: number): void {
    const [a, hasta] = [this.destino(), this.tira()!.hasta];
    this.tira.set(null);
    if (a === de) return;
    if (a) return this.conectar(de, a);
    const r = this.caja().nativeElement.getBoundingClientRect();
    if (this.crea() && x > r.left && x < r.right && y > r.top && y < r.bottom) this.nuevaDesde(de, hasta);
  }

  private nuevaDesde(de: string, p: Punto): void {
    this.nueva.set({ tipo: 'tabla', de, queda: true, p: this.lugarLibre({ x: p.x, y: p.y - ALTO / 2 }) });
  }

  protected tocarSalida(e: MouseEvent, de: string): void {
    e.stopPropagation();
    this.empezarLinea(de);
  }

  private empezarLinea(de: string): void {
    this.cerrarTodo();
    const s = salida(this.store.lugar(de));
    this.tira.set({ de, hasta: { x: s.x + 30, y: s.y }, fija: true, quieta: true });
  }

  protected seguirMouse(e: PointerEvent): void {
    const t = this.tira();
    if (t?.fija) this.tira.set({ ...t, hasta: this.punto(e.clientX, e.clientY), quieta: false });
  }

  protected tocarFondo(e: MouseEvent): void {
    const t = this.tira();
    if (e.target !== this.plano().nativeElement) return;
    this.cerrarTodo();
    if (t?.fija && this.crea()) this.nuevaDesde(t.de, this.punto(e.clientX, e.clientY));
  }

  protected dejar(): void {
    if (this.tira() || this.situacion()) this.cerrarTodo();
  }

  private cerrarTodo(): void {
    this.tira.set(null);
    this.nueva.set(null);
    this.nombrando.set('');
    this.conexion.set('');
    this.situacion.set('');
  }

  protected elegirSituacion(nombre: string): void {
    this.cerrarTodo();
    this.situacion.set(nombre);
  }

  protected readonly recibeRegla = (p: PiezaJalada) => p.tipo === 'nueva' && this.crea();

  // Una función por regla, para que Angular no la vea distinta en cada vuelta.
  private readonly reciben = new Map<string, (p: PiezaJalada) => boolean>();
  protected recibeSituacion(codigo: string): (p: PiezaJalada) => boolean {
    if (!this.reciben.has(codigo)) this.reciben.set(codigo, (p) => p.tipo === 'situacion' && !this.errorPrever(p.id, codigo));
    return this.reciben.get(codigo)!;
  }

  private errorPrever(situacion: string, codigo: string): string {
    const r = this.reglasService.regla(codigo);
    if (r && this.reglasService.conSituacion(situacion).includes(r)) return `${codigo} ya la prevé.`;
    return this.reglasService.errorTocar(codigo);
  }

  protected soltarNueva(s: Soltada): void {
    const p = this.punto(s.x, s.y);
    this.cerrarTodo();
    this.nueva.set({ tipo: s.pieza.id as TipoRegla, queda: true, p: this.lugarLibre({ x: p.x - 20, y: p.y - 20 }) });
  }

  protected abrirNueva(tipo: TipoRegla): void {
    this.cerrarTodo();
    this.nueva.set({ tipo, queda: false, p: this.lugarLibre({ x: MARGEN + this.caja().nativeElement.scrollLeft, y: MARGEN }) });
  }

  private lugarLibre(p: Punto): Punto {
    return libre(
      { x: this.cabe(p.x, FORMULARIO), y: p.y },
      this.codigos().map((c) => this.store.lugar(c)),
    );
  }

  protected creada(codigo: string): void {
    const n = this.nueva();
    this.nueva.set(null);
    if (n?.queda) this.store.fijar(codigo, n.p);
    if (n?.de) this.conectar(n.de, codigo);
    else this.interfazService.avisar(`Se creó ${codigo}. Ábrela para completarla.`);
  }

  protected traer(codigo: string): void {
    this.store.traer(codigo);
    this.interfazService.avisar(`${codigo} ya está en el lienzo. Jala su punto para conectarla.`);
  }

  // Clic derecho: en el fondo, en una línea o en una regla.
  private lugarMenu: Punto = { x: MARGEN, y: MARGEN };
  private ventanaMenu: Punto = { x: 0, y: 0 };
  protected anotarLugar(e: MouseEvent): void {
    this.ventanaMenu = { x: e.clientX, y: e.clientY };
    this.lugarMenu = this.punto(e.clientX, e.clientY);
  }

  protected readonly menuFondo = (): ItemMenu[] => [
    ...(this.crea() ? TIPOS_REGLA.map((t) => ({ id: t.id, etiqueta: t.t, icono: t.icono })) : []),
    ...(this.edita() && this.movidas() ? [{ id: 'ordenar', etiqueta: 'Ordenar todo', icono: 'rejilla', separa: true }] : []),
  ];

  protected hacerFondo(id: string): void {
    if (id === 'ordenar') return this.store.ordenar();
    this.cerrarTodo();
    this.nueva.set({ tipo: id as TipoRegla, queda: true, p: this.lugarLibre(this.lugarMenu) });
  }

  protected readonly menuLinea = (a: string): ItemMenu[] => {
    const error = this.reglasService.errorTocar(a);
    const quitar: ItemMenu = { id: 'quitar', etiqueta: 'Quitar la conexión', icono: 'papelera', tono: 'peligro', separa: true };
    return [
      { id: 'ver', etiqueta: 'Ver cómo la usa', icono: 'ojo' },
      { id: 'abrir', etiqueta: `Abrir ${a}`, icono: 'entrar' },
      ...(this.edita() ? [{ ...quitar, ...(error ? { deshabilitado: true, ayuda: error } : {}) }] : []),
    ];
  };

  protected hacerLinea(id: string, l: { id: string; de: string; a: string }): void {
    if (id === 'ver') this.conexion.set(l.id);
    else if (id === 'quitar') this.quitar(l.de, l.a);
    else void this.router.navigate(['/reglas', l.a]);
  }

  protected readonly menuNodo = (codigo: string): ItemMenu[] => {
    const error = this.reglasService.errorTocar(codigo);
    const bloqueo = error ? { deshabilitado: true, ayuda: error } : {};
    const propias: ItemMenu[] = [
      { id: 'conectar', etiqueta: 'Conectar con otra regla', icono: 'conexion' },
      { id: 'prever', etiqueta: 'Prever una situación', icono: 'lluvia', ...bloqueo },
      { id: 'nombrar', etiqueta: 'Cambiar el nombre', icono: 'lapiz', ...bloqueo },
      ...(this.store.sacables().includes(codigo) ? [{ id: 'sacar', etiqueta: 'Sacar del lienzo', icono: 'x' }] : []),
    ];
    return this.accionesService.menu(this.reglasService.regla(codigo)!, this.edita() ? propias : []);
  };

  protected hacerNodo(id: string, codigo: string): void {
    if (id === 'conectar') return this.empezarLinea(codigo);
    if (id === 'prever') return this.elegirCual(codigo);
    if (id === 'sacar') return this.store.sacar(codigo);
    if (id === 'nombrar') {
      this.cerrarTodo();
      return this.nombrando.set(codigo);
    }
    if (id !== 'duplicar') return this.accionesService.hacer(id, codigo);
    // La copia queda cerca, lista para ponerle su nombre.
    const p = this.store.lugar(codigo);
    const copia = this.accionesService.duplicar(codigo);
    if (!copia) return;
    this.store.fijar(copia.codigo, this.lugarLibre({ x: p.x + 24, y: p.y + ALTO + 24 }));
    this.cerrarTodo();
    this.nombrando.set(copia.codigo);
  }

  private elegirCual(codigo: string): void {
    const items = this.situacionesService.lista().map((s) => {
      const ayuda = this.errorPrever(s.nombre, codigo);
      return { id: s.nombre, etiqueta: s.nombre, icono: alcanceDe(s.alcance).icono, ...(ayuda ? { deshabilitado: true, ayuda } : {}) };
    });
    const { x, y } = this.ventanaMenu;
    this.interfazService.abrirMenu(x, y, items, (s) => this.prever(s, codigo), '¿Qué puede pasar?');
  }

  protected renombrar(codigo: string, nombre: string): void {
    this.nombrando.set('');
    this.hacer(codigo, `${codigo} ahora se llama ${nombre}.`, () => this.reglasService.renombrar(codigo, nombre));
  }

  private conectar(de: string, a: string): void {
    this.hacer(a, `${this.nombre(a)} ahora usa ${this.nombre(de)}.`, () => {
      this.reglasService.conectar(de, a);
      this.store.enderezar(de, a);
    });
  }

  protected quitar(de: string, a: string): void {
    this.conexion.set('');
    // La de otro proceso sigue a la vista, por si se conecta con otra.
    if (this.reglasService.regla(de)?.proceso !== this.proceso()) this.store.traer(de);
    this.hacer(a, `${this.nombre(a)} ya no usa ${this.nombre(de)}.`, () => this.reglasService.desconectar(de, a));
  }

  protected prever(situacion: string, codigo: string): void {
    this.hacer(codigo, `${this.nombre(codigo)} ya prevé ${situacion}. Falta decir qué pasa.`, () =>
      this.reglasService.prever(situacion, codigo),
    );
  }

  private hacer(codigo: string, texto: string, fn: () => void): void {
    try {
      fn();
      const v = ultima(this.reglasService.regla(codigo)!);
      const detalle = v.n > 1 ? `Quedó en la versión ${v.n}, en borrador. La anterior sigue rigiendo.` : undefined;
      this.interfazService.avisar(texto, 'ok', detalle);
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}

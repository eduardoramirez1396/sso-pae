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
import { NuevaSituacion } from '@features/situaciones/components/nueva-situacion/nueva-situacion';
import { AlcancesService } from '@features/alcances/services/alcances.service';
import { SituacionesService } from '@features/situaciones/services/situaciones.service';
import { Icono } from '@shared/ui/icono/icono';
import { PiezaJalada, Soltada } from '@shared/ui/jalar/jalar.model';
import { JalarService } from '@shared/ui/jalar/jalar.service';
import { seguir } from '@shared/ui/jalar/seguir.util';
import { Suelta } from '@shared/ui/jalar/suelta.directive';
import { Menu } from '@shared/ui/menu-contextual/menu.directive';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { ProcesosService } from '../../services/procesos.service';
import { ALTO, ANCHO, caben, dentro, libre, MARGEN, Punto } from '../../utils/lienzo.util';
import { borde, correr, Lado, ladoCerca, ladoHacia, Lados, LADOS, trazoLibre } from '../../utils/ruta.util';
import { ConexionReglas } from '../conexion-reglas/conexion-reglas';
import { ModoNodo, Nodo, NodoRegla } from '../nodo-regla/nodo-regla';
import { PaletaReglas } from '../paleta-reglas/paleta-reglas';
import { ReglaRapida } from '../regla-rapida/regla-rapida';
import { RenombrarRegla } from '../renombrar-regla/renombrar-regla';
import { LienzoStore } from './lienzo.store';

const VIAJE = 320;
const FORMULARIO = 264;
const SITUACION = 300;
const OTRA = ' otra';
const TACTIL = matchMedia('(hover: none)').matches;
const CON_MOUSE = 'Jala un punto verde hasta la regla que usa su resultado. Con clic derecho hay más opciones.';

// El punto de la derecha es el de siempre: si se jala de ahí, la línea puede salir por donde convenga.
const elegido = (l?: Lado) => (l === 'derecha' ? undefined : l);

type Linea = ReturnType<LienzoStore['rutas']>[number];

// Las reglas se conectan jalando una línea: el resultado de una entra en la otra.
@Component({
  selector: 'app-lienzo-reglas',
  imports: [ConexionReglas, Icono, Menu, NodoRegla, NuevaSituacion, PaletaReglas, ReglaRapida, RenombrarRegla, Suelta],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [LienzoStore],
  host: {
    class: 'tarjeta flex overflow-clip max-md:flex-col',
    '[class.en-grande]': 'grande()',
    '(document:keydown.escape)': 'escapar($event)',
  },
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
  private readonly alcancesService = inject(AlcancesService);
  private readonly accionesService = inject(AccionesReglaService);
  private readonly router = inject(Router);

  readonly proceso = input.required<string>();

  private readonly caja = viewChild.required<ElementRef<HTMLElement>>('caja');
  private readonly barra = viewChild<ElementRef<HTMLElement>>('barra');
  private readonly plano = viewChild.required<ElementRef<HTMLElement>>('plano');
  protected readonly ANCHO = ANCHO;
  protected readonly ALTO = ALTO;
  protected readonly FORMULARIO = FORMULARIO;
  protected readonly SITUACION = SITUACION;

  protected readonly titulo = computed(() => this.procesosService.proceso(this.proceso())?.nombre ?? '');
  private readonly activo = computed(() => !!this.procesosService.proceso(this.proceso())?.activo);
  protected readonly edita = computed(() => this.activo() && this.sesionService.puede('REG/REG/MOD'));
  protected readonly crea = computed(() => this.edita() && this.sesionService.puede('REG/REG/REG'));
  protected readonly codigos = computed(() => this.store.nodos().map((n) => n.codigo));
  protected readonly movidas = this.store.movidas;

  protected readonly sobre = signal('');
  protected readonly sobreLinea = signal('');
  // La línea que se está jalando y el punto del que sale. Fija: se tocó el punto y falta tocar la otra regla.
  protected readonly tira = signal<{ de: string; lado?: Lado; hasta: Punto; fija: boolean; quieta?: boolean } | null>(null);
  protected readonly nueva = signal<{ tipo: TipoRegla; p: Punto; de?: string; lado?: Lado; queda: boolean } | null>(null);
  protected readonly conexion = signal('');
  protected readonly nombrando = signal('');
  // Una situación que todavía no existe, y la regla que la espera.
  protected readonly otra = signal<{ p: Punto; codigo: string; nombre: string } | null>(null);
  protected readonly situacion = signal('');
  protected readonly grande = signal(false);
  // En el celular las piezas se abren solo para agregar.
  protected readonly agregando = signal(false);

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
  protected readonly eligiendo = computed(() => this.fija() || !!this.situacion());
  protected readonly guia = computed(() => {
    if (this.fija()) return `¿Qué regla usa el resultado de ${this.nombre(this.desde())}?`;
    if (!this.edita()) return 'Toca una línea para ver cómo una regla usa a la otra.';
    if (!this.situacion()) return TACTIL ? 'Toca un punto verde y después la regla que usa su resultado.' : CON_MOUSE;
    const n = this.cambian().length;
    if (!n) return `Toca las reglas que deben cambiar con ${this.situacion()}.`;
    return `${this.situacion()} cambia ${n} ${n === 1 ? 'regla' : 'reglas'} de aquí. Toca otra si también debe cambiar.`;
  });

  protected readonly trazos = computed(() => {
    const c = this.cambian();
    return this.store.rutas().map((l) => ({
      ...l,
      punta: `translate(${l.fin.x} ${l.fin.y}) rotate(${l.gira})`,
      viva: this.conexion() === l.id || this.sobreLinea() === l.id || this.sobre() === l.de || this.sobre() === l.a,
      opaca: !!this.desde() || (!!c.length && !(c.includes(l.de) && c.includes(l.a))),
    }));
  });

  // Si se suelta sobre un punto, la línea llega por ahí; si no, por el lado que convenga.
  protected readonly llega = computed(() => {
    const [t, d] = [this.tira(), this.destino()];
    return t && d && d !== t.de ? ladoCerca(t.hasta, this.store.lugar(d)) : undefined;
  });
  private readonly sale = computed(() => this.tira()?.lado);
  private readonly probada = computed(() => {
    const [de, a] = [this.desde(), this.destino()];
    return de && a && a !== de && !this.aviso() ? this.store.probar(de, a, { de: elegido(this.sale()), a: this.llega() }).d : '';
  });
  protected readonly trazoTira = computed(() => {
    const t = this.tira();
    if (!t) return '';
    if (this.probada()) return this.probada();
    const n = this.store.lugar(t.de);
    const lado = t.lado ?? ladoHacia(n, t.hasta);
    return trazoLibre(borde(n, lado), lado, t.hasta);
  });

  // Lo que muestra cada ficha. Solo cambia si cambia la regla de la que se jala o la que está debajo del puntero.
  protected readonly fichas = computed(() =>
    this.store.nodos().map((n) => ({ ...n, modo: this.modo(n.codigo), elegir: this.textoElegir(n), bloqueo: this.bloqueo(n.codigo) })),
  );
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
    const raiz = document.documentElement.classList;
    effect(() => void raiz.toggle('con-lienzo-grande', this.grande()));
    inject(DestroyRef).onDestroy(() => {
      raiz.remove('con-lienzo-grande');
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
  private antes: Record<string, Punto> = {};
  private animarLugares(): void {
    effect(() => {
      const a = this.store.lugares();
      const de = untracked(() => this.store.paso()) ?? this.antes;
      this.antes = a;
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

  private readonly fija = computed(() => !!this.tira()?.fija);
  private modo(codigo: string): ModoNodo {
    if (this.desde()) {
      if (codigo === this.desde()) return '';
      if (this.errores()[codigo]) return 'noVale';
      return this.destino() === codigo ? 'encima' : 'vale';
    }
    const p = this.jalarService.pieza();
    if (p?.tipo === 'situacion') return this.errorPrever(p.id, codigo) ? 'noVale' : 'vale';
    if (this.situacion() && this.cambian().length) return this.cambian().includes(codigo) ? 'cambia' : 'apagada';
    return '';
  }

  // Con un clic también se conecta o se prevé: sirve para el teclado y el celular.
  private textoElegir(n: Nodo): string {
    if (this.fija()) return n.codigo === this.desde() ? '' : `${n.nombre} usa ${this.nombre(this.desde())}`;
    if (!this.situacion() || this.cambianDirecto().includes(n.codigo)) return '';
    return `Prever ${this.situacion()} en ${n.nombre}`;
  }

  private readonly cambianDirecto = computed(() =>
    this.situacion() ? this.reglasService.conSituacion(this.situacion()).map((r) => r.codigo) : [],
  );

  private bloqueo(codigo: string): string {
    return this.desde() ? (this.errores()[codigo] ?? '') : this.situacion() ? this.errorPrever(this.situacion(), codigo) : '';
  }

  protected elegirNodo(codigo: string): void {
    const t = this.tira();
    if (t) {
      const lados = { de: elegido(t.lado), a: this.llega() };
      this.tira.set(null);
      this.conectar(t.de, codigo, lados);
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
          const { p } = this.store.movida()!;
          // Sigue desde donde se soltó, no desde donde estaba.
          this.antes = { ...this.antes, [codigo]: p };
          this.store.fijar(codigo, p);
          this.store.movida.set(null);
        },
        cancelar: () => this.store.movida.set(null),
      },
      this.caja().nativeElement,
    );
  }

  protected jalarLinea(e: PointerEvent, lado: Lado, de: string): void {
    if (e.button || e.ctrlKey) return;
    this.parar = seguir(
      e,
      {
        empezar: () => this.cerrarTodo(),
        mover: (x, y) => this.tira.set({ de, lado, hasta: this.punto(x, y), fija: false }),
        soltar: (x, y) => this.soltarLinea(x, y),
        cancelar: () => this.tira.set(null),
      },
      this.caja().nativeElement,
    );
  }

  private soltarLinea(x: number, y: number): void {
    const { de, lado, hasta } = this.tira()!;
    const [a, llega] = [this.destino(), this.llega()];
    this.tira.set(null);
    if (a === de) return;
    if (a) return this.conectar(de, a, { de: elegido(lado), a: llega });
    const r = this.caja().nativeElement.getBoundingClientRect();
    if (this.crea() && x > r.left && x < r.right && y > r.top && y < r.bottom) this.nuevaDesde(de, hasta, lado);
  }

  // Se soltó en un lugar vacío: la regla nueva queda ahí, con la línea ya puesta.
  private nuevaDesde(de: string, p: Punto, lado?: Lado): void {
    const n = this.store.lugar(de);
    const hacia = lado ?? ladoHacia(n, p);
    const q = {
      x: hacia === 'derecha' ? p.x : hacia === 'izquierda' ? p.x - ANCHO : p.x - ANCHO / 2,
      y: hacia === 'abajo' ? p.y : hacia === 'arriba' ? p.y - ALTO : p.y - ALTO / 2,
    };
    this.nueva.set({ tipo: 'tabla', de, lado: elegido(lado), queda: true, p: this.lugarLibre(q) });
  }

  protected tocarSalida(e: MouseEvent, lado: Lado, de: string): void {
    e.stopPropagation();
    this.empezarLinea(de, lado);
  }

  private empezarLinea(de: string, lado?: Lado): void {
    this.cerrarTodo();
    const s = borde(this.store.lugar(de), lado ?? 'derecha');
    this.tira.set({ de, lado, hasta: correr(s, lado ?? 'derecha', 30), fija: true, quieta: true });
  }

  protected seguirMouse(e: PointerEvent): void {
    const t = this.tira();
    if (t?.fija) this.tira.set({ ...t, hasta: this.punto(e.clientX, e.clientY), quieta: false });
  }

  protected tocarFondo(e: MouseEvent): void {
    const t = this.tira();
    if (e.target !== this.plano().nativeElement) return;
    this.cerrarTodo();
    if (t?.fija && this.crea()) this.nuevaDesde(t.de, this.punto(e.clientX, e.clientY), t.lado);
  }

  protected dejar(): void {
    this.cerrarTodo();
  }

  // Esc cierra primero lo que esté abierto y después deja de verse en grande.
  protected escapar(e: Event): void {
    if (this.tira() || this.situacion()) return this.cerrarTodo();
    const encima = (e.target as HTMLElement).closest?.(
      'app-regla-rapida, app-nueva-situacion, app-renombrar-regla, app-conexion-reglas, app-selector, [role=menu]',
    );
    if (this.grande() && !encima && !e.defaultPrevented) this.grande.set(false);
  }

  private cerrarTodo(): void {
    this.agregando.set(false);
    this.tira.set(null);
    this.nueva.set(null);
    this.nombrando.set('');
    this.otra.set(null);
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
    const p = this.aLaVista();
    // Si ya se bajó, la regla se queda donde se creó.
    this.nueva.set({ tipo, queda: p.y > MARGEN, p: this.lugarLibre(p) });
  }

  // Donde empieza lo que se ve del lienzo.
  private aLaVista(): Punto {
    const caja = this.caja().nativeElement;
    const tapa = Math.max(caja.getBoundingClientRect().top, this.barra()?.nativeElement.getBoundingClientRect().bottom ?? 0);
    return { x: MARGEN + caja.scrollLeft, y: MARGEN + Math.max(0, tapa - this.plano().nativeElement.getBoundingClientRect().top) };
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
    if (n?.de) this.conectar(n.de, codigo, { de: n.lado });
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

  protected readonly menuLinea = (l: Linea): ItemMenu[] => {
    const error = this.reglasService.errorTocar(l.a);
    const quitar: ItemMenu = { id: 'quitar', etiqueta: 'Quitar la conexión', icono: 'papelera', tono: 'peligro', separa: true };
    return [
      { id: 'ver', etiqueta: 'Ver cómo la usa', icono: 'ojo' },
      { id: 'abrir', etiqueta: `Abrir ${l.a}`, icono: 'entrar' },
      ...(this.edita()
        ? [
            { id: 'de', etiqueta: 'Que salga por otro lado', icono: 'salir', separa: true },
            { id: 'a', etiqueta: 'Que llegue por otro lado', icono: 'entrar' },
            ...(l.lados ? [{ id: 'sola', etiqueta: 'Que se acomode sola', icono: 'chispas' }] : []),
            { ...quitar, ...(error ? { deshabilitado: true, ayuda: error } : {}) },
          ]
        : []),
    ];
  };

  protected hacerLinea(id: string, l: Linea): void {
    if (id === 'ver') this.conexion.set(l.id);
    else if (id === 'quitar') this.quitar(l.de, l.a);
    else if (id === 'sola') this.store.ponerLados(l.id);
    else if (id === 'de' || id === 'a') this.elegirLado(l, id);
    else void this.router.navigate(['/reglas', l.a]);
  }

  private elegirLado(l: Linea, punta: 'de' | 'a'): void {
    const items = LADOS.map((x) => ({
      id: x.id,
      etiqueta: x.t,
      icono: x.icono,
      ...(l.lados?.[punta] === x.id ? { deshabilitado: true, hecho: true } : {}),
    }));
    const { x, y } = this.ventanaMenu;
    const titulo = punta === 'de' ? `¿Por dónde sale de ${l.de}?` : `¿Por dónde llega a ${l.a}?`;
    this.interfazService.abrirMenu(x, y, items, (lado) => this.store.ponerLados(l.id, { ...l.lados, [punta]: lado as Lado }), titulo);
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
    const puestas = this.puestas(codigo);
    const items: ItemMenu[] = this.situacionesService.lista().map((s) => ({
      id: s.nombre,
      etiqueta: s.nombre,
      icono: this.alcancesService.de(s.alcance).icono,
      tambien: s.descripcion,
      ...(puestas.includes(s.nombre) ? { hecho: true, ayuda: 'Ya está en esta regla' } : {}),
    }));
    items.push({ id: OTRA, etiqueta: 'Otra situación', icono: 'mas', separa: true, siempre: true });
    const { x, y } = this.ventanaMenu;
    const hacer = (s: string, escrito: string) => {
      if (s === OTRA) this.abrirOtra(codigo, escrito);
      else if (puestas.includes(s)) void this.router.navigate(['/reglas', codigo]);
      else this.prever(s, codigo);
    };
    this.interfazService.abrirMenu(x, y, items, hacer, '¿Qué puede pasar?');
  }

  private puestas(codigo: string): string[] {
    return this.situacionesService
      .lista()
      .map((s) => s.nombre)
      .filter((s) => this.reglasService.conSituacion(s).some((r) => r.codigo === codigo));
  }

  protected abrirOtra(codigo: string, nombre: string): void {
    this.cerrarTodo();
    const p = codigo ? this.store.lugar(codigo) : this.aLaVista();
    this.otra.set({ p, codigo, nombre });
  }

  // Si se pidió desde una regla, queda prevista en ella. Si no, falta decir en cuáles.
  protected conOtra(situacion: string, codigo: string): void {
    this.otra.set(null);
    if (codigo) this.prever(situacion, codigo);
    else this.elegirSituacion(situacion);
  }

  protected renombrar(codigo: string, nombre: string): void {
    this.nombrando.set('');
    this.hacer(codigo, `${codigo} ahora se llama ${nombre}.`, () => this.reglasService.renombrar(codigo, nombre));
  }

  private conectar(de: string, a: string, lados: Lados = {}): void {
    this.hacer(a, `${this.nombre(a)} ahora usa ${this.nombre(de)}.`, () => {
      this.reglasService.conectar(de, a);
      if (lados.de || lados.a) this.store.ponerLados(`${de}>${a}`, lados);
    });
  }

  protected quitar(de: string, a: string): void {
    this.conexion.set('');
    // La de otro proceso sigue a la vista, por si se conecta con otra.
    if (this.reglasService.regla(de)?.proceso !== this.proceso()) this.store.traer(de);
    this.hacer(a, `${this.nombre(a)} ya no usa ${this.nombre(de)}.`, () => {
      this.reglasService.desconectar(de, a);
      this.store.ponerLados(`${de}>${a}`);
    });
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

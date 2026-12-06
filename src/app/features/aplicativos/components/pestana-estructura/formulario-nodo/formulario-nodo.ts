import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { ACCIONES_BASE } from '../../../data/estructuras.semilla';
import { ModuloApp } from '../../../models/estructura.model';
import { ConsultaAplicativosService } from '../../../services/consulta-aplicativos.service';
import { EdicionAplicativoService } from '../../../services/edicion-aplicativo.service';
import { EstructurasService } from '../../../services/estructuras.service';
import { accionesDe, resolver, todasLasFilas } from '../../../utils/estructura.util';
import { EstructuraEditorStore } from '../estructura-editor.store';
import { HIJO_NIVEL, NOMBRE_NIVEL } from '../nivel.data';

@Component({
  selector: 'app-formulario-nodo',
  imports: [FormsModule, Icono, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './formulario-nodo.html',
  host: { class: 'contents' },
})
export class FormularioNodo {
  private readonly edicionAplicativoService = inject(EdicionAplicativoService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly estructurasService = inject(EstructurasService);
  protected readonly editor = inject(EstructuraEditorStore);

  protected readonly HIJO_NIVEL = HIJO_NIVEL;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly fCodigo = signal('');
  protected readonly fNombre = signal('');
  protected readonly fAcciones = signal<string[]>([]);
  protected readonly fSugerida = signal('');
  protected readonly intento = signal(false);
  protected readonly sugerencias = computed<OpcionSelector[]>(() => {
    const i = this.editor.info();
    const ya = new Set(i.hijos.map((h) => h.nombre.toLowerCase()));
    const vistos = new Set<string>();
    const out: OpcionSelector[] = [];
    for (const c of this.consultaAplicativosService.clientes()) {
      const mods = c.clientId === this.editor.app() ? this.editor.mods() : this.estructurasService.estructura(c.clientId);
      const items =
        i.nivel === 'app'
          ? mods.map((m) => ({ codigo: m.codigo, nombre: m.nombre }))
          : todasLasFilas(mods).map((f) => ({ codigo: f.opcion.codigo, nombre: f.opcion.nombre }));
      for (const x of items) {
        const k = x.nombre.toLowerCase();
        if (ya.has(k) || vistos.has(k)) continue;
        vistos.add(k);
        out.push({
          valor: `${x.codigo}|${x.nombre}`,
          etiqueta: x.nombre,
          detalle: `${x.codigo} · ${c.nombre}`,
          grupo: c.clientId === this.editor.app() ? 'En este aplicativo' : 'En otros aplicativos',
        });
      }
    }
    return out;
  });
  protected readonly opcionesAccion = computed<OpcionSelector[]>(() => {
    const ya = new Set(this.editor.info().hijos.map((h) => h.codigo));
    const comunes = Object.entries(ACCIONES_BASE)
      .filter(([c]) => !ya.has(c))
      .map(([codigo, nombre]) => ({ valor: codigo, etiqueta: nombre, detalle: codigo, grupo: 'Comunes' }));
    const otras = new Map<string, string>();
    for (const c of this.consultaAplicativosService.clientes())
      for (const a of accionesDe(c.clientId === this.editor.app() ? this.editor.mods() : this.estructurasService.estructura(c.clientId)))
        if (!ACCIONES_BASE[a.codigo] && !ya.has(a.codigo)) otras.set(a.codigo, a.nombre);
    return [
      ...comunes,
      ...[...otras].map(([codigo, nombre]) => ({ valor: codigo, etiqueta: nombre, detalle: codigo, grupo: 'Usadas en otros lugares' })),
    ];
  });
  protected readonly errCodigo = computed(() => {
    const c = this.fCodigo();
    if (!c) return 'Escribe el código.';
    if (!/^[A-Z0-9]{2,8}$/.test(c)) return 'De 2 a 8 letras o números, sin espacios.';
    if (this.editor.modo() === 'agregar' && this.editor.info().hijos.some((h) => h.codigo === c)) return `Ya existe ${c} en este nivel.`;
    return '';
  });
  protected readonly errNombre = computed(() => {
    const n = this.fNombre().trim();
    if (!n) return this.editor.modo() === 'agregar' ? 'Elige o escribe un nombre.' : 'Escribe el nombre.';
    if (n.length < 3) return 'Mínimo 3 caracteres.';
    if (this.editor.modo() === 'agregar' && this.editor.info().hijos.some((h) => h.nombre.toLowerCase() === n.toLowerCase()))
      return 'Ya existe con ese nombre en este nivel.';
    return '';
  });
  protected readonly agregandoAcciones = computed(
    () => this.editor.modo() === 'agregar' && this.editor.info().nivel === 'opcion' && this.editor.agregarQue() === 'accion',
  );
  protected readonly titulo = computed(() => {
    if (this.editor.modo() === 'editar') return 'Editar';
    if (this.agregandoAcciones()) return 'Agregar acciones en';
    return 'Agregar ' + HIJO_NIVEL[this.editor.info().nivel] + ' en';
  });
  protected readonly errAcciones = computed(() => (this.fAcciones().length ? '' : 'Elige o crea al menos una acción.'));

  constructor() {
    if (this.editor.modo() === 'editar') {
      this.fCodigo.set(this.editor.info().codigo);
      this.fNombre.set(this.editor.info().nombre);
    }
    setTimeout(() => this.host.nativeElement.querySelector<HTMLInputElement>('#f-nom, #f-acc')?.focus(), 80);
  }

  protected cancelar(): void {
    this.editor.modo.set('ver');
  }

  protected codigo(e: Event): void {
    const el = e.target as HTMLInputElement;
    const v = el.value
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 8);
    el.value = v;
    this.fCodigo.set(v);
  }

  private sugerirCodigo(nombre: string, usados: Set<string>): string {
    const palabras = nombre
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9 ]/g, '')
      .split(' ')
      .filter((p) => p.length > 2);
    let base = (palabras.length > 1 ? palabras.map((p) => p[0]).join('') : (palabras[0] ?? 'NUEVO')).slice(0, palabras.length > 1 ? 4 : 3);
    if (base.length < 2) base = (base + 'X').slice(0, 2);
    let c = base;
    for (let n = 2; usados.has(c); n++) c = `${base.slice(0, 6)}${n}`;
    return c;
  }

  protected elegirSugerencia(v: string): void {
    this.fSugerida.set(v);
    const usados = new Set(this.editor.info().hijos.map((h) => h.codigo));
    if (!v) {
      this.fNombre.set('');
      this.fCodigo.set('');
      return;
    }
    const [codigo, nombre] = v.includes('|') ? v.split('|') : ['', v];
    this.fNombre.set(nombre);
    this.fCodigo.set(codigo && !usados.has(codigo) ? codigo : this.sugerirCodigo(nombre, usados));
  }

  protected aplicar(): void {
    this.intento.set(true);
    const i = this.editor.info();
    const app = this.editor.app();
    const sel = this.editor.sel();
    const [m] = sel.split('/');
    const opcionEn = (mods: ModuloApp[]) => resolver(mods, sel).cadena.at(-1)!;
    if (this.agregandoAcciones()) {
      if (this.errAcciones()) return;
      const conocidas = new Map(this.opcionesAccion().map((x) => [x.valor, x.etiqueta]));
      const usados = new Set(i.hijos.map((h) => h.codigo));
      const nuevas = this.fAcciones().map((v) => {
        const codigo = conocidas.has(v) ? v : this.sugerirCodigo(v, usados);
        usados.add(codigo);
        return { codigo, nombre: conocidas.get(v) ?? v };
      });
      this.edicionAplicativoService.modificar(
        app,
        `agregó ${nuevas.length === 1 ? 'la acción' : 'las acciones'} ${nuevas.map((x) => `${x.nombre}`).join(', ')} en ${i.nombre}`,
        (mods) => {
          const op = opcionEn(mods);
          for (const x of nuevas) op.acciones.push({ ...x, estado: 'activo' });
        },
      );
      this.editor.modo.set('ver');
      return;
    }
    if (this.errCodigo() || this.errNombre()) return;
    const nombre = this.fNombre().trim();
    if (this.editor.modo() === 'editar') {
      if (nombre !== i.nombre)
        this.edicionAplicativoService.modificar(app, `renombró ${NOMBRE_NIVEL[i.nivel].toLowerCase()} ${i.nombre} a ${nombre}`, (mods) => {
          const x = this.editor.buscar(mods, sel);
          if (x) x.nombre = nombre;
        });
      this.editor.modo.set('ver');
      return;
    }
    const codigo = this.fCodigo();
    if (i.nivel === 'app') {
      this.edicionAplicativoService.modificar(app, `agregó el módulo ${nombre} (${codigo})`, (mods) =>
        mods.push({ codigo, nombre, estado: 'activo', opciones: [] }),
      );
      this.editor.sel.set(codigo);
    } else if (i.nivel === 'modulo') {
      this.edicionAplicativoService.modificar(app, `agregó la opción ${nombre} en ${i.nombre}`, (mods) =>
        mods.find((x) => x.codigo === m)!.opciones.push({ codigo, nombre, estado: 'activo', acciones: [] }),
      );
      this.editor.sel.set(`${m}/${codigo}`);
    } else if (i.nivel === 'opcion') {
      this.edicionAplicativoService.modificar(app, `agregó la subopción ${nombre} en ${i.nombre}`, (mods) =>
        (opcionEn(mods).opciones ??= []).push({ codigo, nombre, estado: 'activo', acciones: [] }),
      );
      this.editor.sel.set(`${sel}/${codigo}`);
    }
    this.editor.colapsados.update((s) => {
      const n = new Set(s);
      n.delete(sel);
      return n;
    });
    this.editor.modo.set('ver');
  }
}

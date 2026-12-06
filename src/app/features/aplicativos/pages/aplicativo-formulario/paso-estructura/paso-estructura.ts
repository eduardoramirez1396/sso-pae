import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { ACCIONES_BASE } from '../../../data/estructuras.semilla';
import { EstadoRecurso, ModuloApp, OpcionApp } from '../../../models/estructura.model';
import { ConsultaAplicativosService } from '../../../services/consulta-aplicativos.service';
import { EstructurasService } from '../../../services/estructuras.service';
import { accionesDe, codigoDe, codigosEn, contarOpciones, subopciones } from '../../../utils/estructura.util';
import { AplicativoFormularioStore } from '../aplicativo-formulario.store';

/** Copia una opción con todo lo que cuelga de ella, activa. */
function activa(o: OpcionApp): OpcionApp {
  return {
    ...o,
    estado: 'activo',
    acciones: o.acciones.map((a) => ({ ...a, estado: 'activo' as EstadoRecurso })),
    opciones: subopciones(o).map(activa),
  };
}

@Component({
  selector: 'app-paso-estructura',
  imports: [Icono, Selector, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './paso-estructura.html',
  host: { class: 'block' },
})
export class PasoEstructura {
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly estructurasService = inject(EstructurasService);
  private readonly interfazService = inject(InterfazService);
  protected readonly formulario = inject(AplicativoFormularioStore);

  /** Opción en la que se está escribiendo una subopción: "mi:0.2". */
  protected readonly agregandoEn = signal<string | null>(null);

  protected readonly otrasApps = computed(() =>
    this.consultaAplicativosService.clientes().filter((c) => this.estructurasService.estructura(c.clientId).length),
  );
  protected readonly opcionesAccion = computed<OpcionSelector[]>(() => {
    const base = Object.entries(ACCIONES_BASE).map(([valor, etiqueta]) => ({ valor, etiqueta, detalle: valor, grupo: 'Comunes' }));
    const propias = new Map<string, string>(Object.entries(this.formulario.accionesCreadas()));
    for (const a of accionesDe(this.formulario.modulos())) if (!ACCIONES_BASE[a.codigo]) propias.set(a.codigo, a.nombre);
    return [...base, ...[...propias].map(([valor, etiqueta]) => ({ valor, etiqueta, detalle: valor, grupo: 'De este aplicativo' }))];
  });
  protected readonly sugerenciasModulo = computed<OpcionSelector[]>(() => {
    const usados = new Set(this.formulario.modulos().map((m) => m.nombre.toLowerCase()));
    return this.otrasApps().flatMap((c) =>
      this.estructurasService
        .estructura(c.clientId)
        .filter((m) => !usados.has(m.nombre.toLowerCase()))
        .map((m) => ({
          valor: `copiar:${c.clientId}:${m.codigo}`,
          etiqueta: m.nombre,
          detalle: `${contarOpciones([m])} opciones`,
          grupo: `Copiar de ${c.nombre}`,
        })),
    );
  });

  protected clave(mi: number, camino: number[]): string {
    return `${mi}:${camino.join('.')}`;
  }

  protected numOpciones(m: ModuloApp): number {
    return contarOpciones([m]);
  }

  protected subs(o: OpcionApp): OpcionApp[] {
    return subopciones(o);
  }

  protected usarBase(app: string): void {
    this.formulario.base.set(app);
    if (app === 'blanco') {
      this.formulario.modulos.set([]);
      return;
    }
    this.formulario.modulos.set(
      structuredClone(this.estructurasService.estructura(app)).map((m) => ({
        ...m,
        estado: 'activo' as EstadoRecurso,
        opciones: m.opciones.map(activa),
      })),
    );
    this.interfazService.avisar(`Estructura copiada de ${this.consultaAplicativosService.cliente(app)?.nombre ?? app}`, 'ok');
  }

  protected agregarModulo(v: string, sel: Selector): void {
    if (!v) return;
    const usados = new Set(this.formulario.modulos().map((m) => m.codigo));
    let nuevo: ModuloApp;
    if (v.startsWith('copiar:')) {
      const [, app, cod] = v.split(':');
      const m = structuredClone(this.estructurasService.estructura(app).find((x) => x.codigo === cod)!);
      nuevo = {
        ...m,
        codigo: usados.has(m.codigo) ? codigoDe(m.nombre, usados) : m.codigo,
        estado: 'activo',
        opciones: m.opciones.map(activa),
      };
    } else nuevo = { codigo: codigoDe(v, usados), nombre: v, estado: 'activo', opciones: [] };
    this.formulario.modulos.update((l) => [...l, nuevo]);
    setTimeout(() => sel.valor.set(''));
  }

  protected quitarModulo(mi: number): void {
    this.formulario.modulos.update((l) => l.filter((_, i) => i !== mi));
  }

  protected renombrarModulo(mi: number, v: string): void {
    const nombre = v.trim().replace(/\s+/g, ' ');
    if (nombre.length < 2) return;
    this.mutar((mods) => (mods[mi].nombre = nombre));
  }

  /** Agrega una opción al módulo (camino vacío) o una subopción a la opción del camino. */
  protected agregarOpcion(mi: number, camino: number[], e: Event): void {
    e.preventDefault();
    const el = e.target as HTMLInputElement;
    const nombre = el.value.trim().replace(/\s+/g, ' ');
    if (nombre.length < 2) return;
    this.mutar((mods) => {
      const padre = camino.length ? this.opcionEn(mods, mi, camino) : undefined;
      const lista = padre ? (padre.opciones ??= []) : mods[mi].opciones;
      const usados = padre ? codigosEn(padre) : new Set(lista.map((o) => o.codigo));
      lista.push({ codigo: codigoDe(nombre, usados), nombre, estado: 'activo', acciones: [] });
    });
    el.value = '';
  }

  protected abrirSubopcion(mi: number, camino: number[]): void {
    this.agregandoEn.set(this.clave(mi, camino));
    setTimeout(() => document.getElementById(`sub-${this.clave(mi, camino)}`)?.focus(), 30);
  }

  protected quitarOpcion(mi: number, camino: number[]): void {
    this.mutar((mods) => {
      const padre = camino.length > 1 ? this.opcionEn(mods, mi, camino.slice(0, -1)) : undefined;
      const lista = padre ? (padre.opciones ??= []) : mods[mi].opciones;
      lista.splice(camino.at(-1)!, 1);
    });
  }

  protected renombrarOpcion(mi: number, camino: number[], v: string): void {
    const nombre = v.trim().replace(/\s+/g, ' ');
    if (nombre.length < 2) return;
    this.mutar((mods) => (this.opcionEn(mods, mi, camino).nombre = nombre));
  }

  protected codigosDe(o: OpcionApp): string[] {
    return o.acciones.map((a) => a.codigo);
  }

  protected fijarAcciones(mi: number, camino: number[], valores: string[]): void {
    const nombres = new Map(this.opcionesAccion().map((x) => [x.valor, x.etiqueta]));
    const creadas: Record<string, string> = {};
    this.mutar((mods) => {
      const o = this.opcionEn(mods, mi, camino);
      // Las acciones no pueden repetir el código de una subopción de la misma opción.
      const usados = new Set(subopciones(o).map((s) => s.codigo));
      o.acciones = valores.map((v) => {
        if (nombres.has(v) && !usados.has(v)) {
          usados.add(v);
          return { codigo: v, nombre: nombres.get(v)!, estado: 'activo' as EstadoRecurso };
        }
        const nombre = nombres.get(v) ?? v;
        const codigo = codigoDe(nombre, new Set([...usados, ...nombres.keys()]));
        usados.add(codigo);
        creadas[codigo] = nombre;
        return { codigo, nombre, estado: 'activo' as EstadoRecurso };
      });
    });
    if (Object.keys(creadas).length) this.formulario.accionesCreadas.update((x) => ({ ...x, ...creadas }));
  }

  private opcionEn(mods: ModuloApp[], mi: number, camino: number[]): OpcionApp {
    let o = mods[mi].opciones[camino[0]];
    for (const k of camino.slice(1)) o = subopciones(o)[k];
    return o;
  }

  private mutar(fn: (mods: ModuloApp[]) => void): void {
    const mods = structuredClone(this.formulario.modulos());
    fn(mods);
    this.formulario.modulos.set(mods);
  }
}

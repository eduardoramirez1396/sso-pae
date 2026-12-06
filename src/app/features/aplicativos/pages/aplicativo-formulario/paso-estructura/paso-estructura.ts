import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { ACCIONES_BASE } from '../../../data/estructuras.semilla';
import { EstadoRecurso, ModuloApp } from '../../../models/estructura.model';
import { ConsultaAplicativosService } from '../../../services/consulta-aplicativos.service';
import { EstructurasService } from '../../../services/estructuras.service';
import { codigoDe } from '../../../utils/estructura.util';
import { AplicativoFormularioStore } from '../aplicativo-formulario.store';

@Component({
  selector: 'app-paso-estructura',
  imports: [Icono, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './paso-estructura.html',
  host: { class: 'block' },
})
export class PasoEstructura {
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly estructurasService = inject(EstructurasService);
  private readonly interfazService = inject(InterfazService);
  protected readonly formulario = inject(AplicativoFormularioStore);

  protected readonly otrasApps = computed(() =>
    this.consultaAplicativosService.clientes().filter((c) => this.estructurasService.estructura(c.clientId).length),
  );
  protected readonly opcionesAccion = computed<OpcionSelector[]>(() => {
    const base = Object.entries(ACCIONES_BASE).map(([valor, etiqueta]) => ({ valor, etiqueta, detalle: valor, grupo: 'Comunes' }));
    const propias = new Map<string, string>(Object.entries(this.formulario.accionesCreadas()));
    for (const m of this.formulario.modulos())
      for (const o of m.opciones) for (const a of o.acciones) if (!ACCIONES_BASE[a.codigo]) propias.set(a.codigo, a.nombre);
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
          detalle: `${m.opciones.length} opciones`,
          grupo: `Copiar de ${c.nombre}`,
        })),
    );
  });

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
        opciones: m.opciones.map((o) => ({
          ...o,
          estado: 'activo' as EstadoRecurso,
          acciones: o.acciones.map((a) => ({ ...a, estado: 'activo' as EstadoRecurso })),
        })),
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
      nuevo = { ...m, codigo: usados.has(m.codigo) ? codigoDe(m.nombre, usados) : m.codigo, estado: 'activo' };
    } else nuevo = { codigo: codigoDe(v, usados), nombre: v, estado: 'activo', opciones: [] };
    this.formulario.modulos.update((l) => [...l, nuevo]);
    setTimeout(() => sel.valor.set(''));
  }

  protected quitarModulo(mi: number): void {
    this.formulario.modulos.update((l) => l.filter((_, i) => i !== mi));
  }

  protected agregarOpcion(mi: number, e: Event): void {
    e.preventDefault();
    const el = e.target as HTMLInputElement;
    const nombre = el.value.trim().replace(/\s+/g, ' ');
    if (nombre.length < 2) return;
    this.formulario.modulos.update((l) =>
      l.map((m, i) => {
        if (i !== mi) return m;
        const codigo = codigoDe(nombre, new Set(m.opciones.map((o) => o.codigo)));
        return {
          ...m,
          opciones: [
            ...m.opciones,
            {
              codigo,
              nombre,
              estado: 'activo' as EstadoRecurso,
              acciones: [{ codigo: 'CON', nombre: 'Consultar', estado: 'activo' as EstadoRecurso }],
            },
          ],
        };
      }),
    );
    el.value = '';
  }

  protected quitarOpcion(mi: number, oi: number): void {
    this.formulario.modulos.update((l) => l.map((m, i) => (i === mi ? { ...m, opciones: m.opciones.filter((_, j) => j !== oi) } : m)));
  }

  protected renombrar(mi: number, oi: number | null, v: string): void {
    const nombre = v.trim().replace(/\s+/g, ' ');
    if (nombre.length < 2) return;
    this.formulario.modulos.update((l) =>
      l.map((m, i) =>
        i !== mi ? m : oi === null ? { ...m, nombre } : { ...m, opciones: m.opciones.map((o, j) => (j === oi ? { ...o, nombre } : o)) },
      ),
    );
  }

  protected codigosDe(o: { acciones: { codigo: string }[] }): string[] {
    return o.acciones.map((a) => a.codigo);
  }

  protected fijarAcciones(mi: number, oi: number, valores: string[]): void {
    const nombres = new Map(this.opcionesAccion().map((x) => [x.valor, x.etiqueta]));
    const creadas: Record<string, string> = {};
    const usados = new Set<string>();
    const acciones = valores.map((v) => {
      if (nombres.has(v)) {
        usados.add(v);
        return { codigo: v, nombre: nombres.get(v)!, estado: 'activo' as EstadoRecurso };
      }
      const codigo = codigoDe(v, new Set([...usados, ...nombres.keys()]));
      usados.add(codigo);
      creadas[codigo] = v;
      return { codigo, nombre: v, estado: 'activo' as EstadoRecurso };
    });
    if (Object.keys(creadas).length) this.formulario.accionesCreadas.update((x) => ({ ...x, ...creadas }));
    this.formulario.modulos.update((l) =>
      l.map((m, i) => (i !== mi ? m : { ...m, opciones: m.opciones.map((o, j) => (j === oi ? { ...o, acciones } : o)) })),
    );
  }
}

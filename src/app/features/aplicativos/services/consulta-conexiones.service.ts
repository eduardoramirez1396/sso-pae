import { computed, inject, Injectable } from '@angular/core';
import { IdpStore } from '@core/estado/idp.store';
import { RefsService } from '@core/navegacion/refs.service';
import { DIA } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { sinTildes } from '@shared/utils/texto.util';
import { APP_CONSOLA, PLAZOS_CLAVE } from '../data/conexion.data';
import { DatosConexion, EstadoConexion, ProblemaConexion } from '../models/conexion.model';
import { CuentaServicio } from '../models/cuenta-servicio.model';
import { ConsultaAplicativosService } from './consulta-aplicativos.service';

@Injectable({ providedIn: 'root' })
export class ConsultaConexionesService {
  private readonly idpStore = inject(IdpStore);
  private readonly relojService = inject(RelojService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly refsService = inject(RefsService);

  readonly conexiones = computed(() => this.idpStore.valor().cuentas);

  /** Dónde se ven las conexiones de un aplicativo: la pestaña Conexiones de su ficha. Las de la consola, en la lista de aplicativos. */
  ruta(app: string | undefined): string {
    return app && this.consultaAplicativosService.cliente(app)
      ? `/admin/aplicativos/${this.refsService.de('cliente', app)}?pestana=conexiones`
      : '/admin/aplicativos';
  }

  conFallaDe(app: string): number {
    return this.conexiones().filter((c) => c.aplicativo === app && this.estado(c).id === 'falla').length;
  }

  conexion(id: string): CuentaServicio | undefined {
    return this.idpStore.valor().cuentas.find((c) => c.id === id);
  }

  estado(c: CuentaServicio): EstadoConexion {
    const app = this.consultaAplicativosService.cliente(c.aplicativo);
    const destino = c.destino ?? c.nombre;
    if (c.estado !== 'activa')
      return {
        id: 'desactivada',
        t: 'Desactivada',
        detalle: `${this.consultaAplicativosService.nombreApp(c.aplicativo)} no se conecta a ${destino} hasta que la actives.`,
      };
    if (app?.estado === 'inactivo')
      return { id: 'falla', t: 'Falla', detalle: `${app.nombre} está de baja. Actívalo para que la conexión funcione.` };
    const dias = Math.floor((this.relojService.ahora() - c.ultimaRotacion) / DIA) - c.rotarDias;
    if (dias >= 0)
      return {
        id: 'falla',
        t: 'Falla',
        detalle: `${destino} ya no acepta la clave: venció ${dias === 0 ? 'hoy' : dias === 1 ? 'hace 1 día' : `hace ${dias} días`}.`,
        arreglo: 'clave',
      };
    if (c.prueba && !c.prueba.ok) return { id: 'falla', t: 'Falla', detalle: c.prueba.detalle, arreglo: 'clave' };
    if (!c.prueba) return { id: 'sin_probar', t: 'Sin probar', detalle: 'Pruébala para saber si responde.' };
    if (dias >= -15)
      return {
        id: 'por_vencer',
        t: 'Por vencer',
        detalle: `La clave vence ${dias === -1 ? 'mañana' : `en ${-dias} días`}.`,
        arreglo: 'clave',
      };
    return { id: 'ok', t: 'Funciona', detalle: '' };
  }

  conFalla(): number {
    return this.conexiones().filter((c) => this.estado(c).id === 'falla').length;
  }

  problema(d: DatosConexion): ProblemaConexion | null {
    const igual = (a: string, b: string) => sinTildes(a.trim()) === sinTildes(b.trim());
    const otras = this.idpStore.valor().cuentas.filter((c) => c.id !== d.id);
    const nombre = d.nombre.trim();
    if (nombre.length < 3) return { campo: 'nombre', texto: 'Escribe el nombre.' };
    const repetida = otras.find((c) => igual(c.nombre, nombre));
    if (repetida) return { campo: 'nombre', texto: `Ya existe una conexión llamada ${repetida.nombre}.`, otra: repetida };
    const app = this.consultaAplicativosService.cliente(d.aplicativo);
    if (!app && d.aplicativo !== APP_CONSOLA.clientId) return { campo: 'aplicativo', texto: 'Elige el aplicativo.' };
    if (app && app.estado !== 'activo' && this.conexion(d.id ?? '')?.aplicativo !== d.aplicativo)
      return { campo: 'aplicativo', texto: `${app.nombre} está de baja.` };
    if (d.destino.trim().length < 2) return { campo: 'destino', texto: 'Elige el sistema al que se conecta.' };
    if (d.url.trim() && !/^https:\/\/[^\s/]+\.[^\s]+$/i.test(d.url.trim()))
      return { campo: 'url', texto: 'Debe empezar con https:// y no llevar espacios.' };
    if (!d.datos.length) return { campo: 'datos', texto: 'Elige al menos un dato.' };
    const misma = otras.find(
      (c) =>
        c.aplicativo === d.aplicativo &&
        igual(c.destino ?? '', d.destino) &&
        !!c.envia === d.envia &&
        d.datos.some((x) => (c.datos ?? []).some((y) => igual(x, y))),
    );
    if (misma) {
      const repetidos = (misma.datos ?? []).filter((y) => d.datos.some((x) => igual(x, y)));
      return { campo: 'datos', texto: `${misma.nombre} ya usa ${repetidos.join(', ')} de ${misma.destino}.`, otra: misma };
    }
    if (d.uso.trim().length < 10) return { campo: 'uso', texto: 'Escribe para qué sirve (al menos 10 letras).' };
    if (!PLAZOS_CLAVE.includes(d.rotarDias)) return { campo: 'rotarDias', texto: 'Elige cada cuánto se cambia la clave.' };
    return null;
  }
}

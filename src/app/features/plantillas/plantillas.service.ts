import { inject, Injectable } from '@angular/core';
import { guardar, leer } from '@core/almacenamiento/almacenamiento.util';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { NormasService } from '@features/normas/services/normas.service';
import { Proceso } from '@features/procesos/models/proceso.model';
import { ProcesosService } from '@features/procesos/services/procesos.service';
import { CasosService } from '@features/reglas/services/casos.service';
import { DatosService } from '@features/reglas/services/datos.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { idRegla } from '@features/reglas/utils/contexto.util';
import { limpio } from '@features/reglas/utils/valor.util';
import { ResultadosService } from '@features/resultados/services/resultados.service';
import { seguridad } from './data/seguridad.data';
import { Plantilla } from './models/plantilla.model';
import { eventosDe } from './utils/eventos.util';
import { Cambio, con, sumarCasos, sumarDatos, sumarReglas, tocada } from './utils/sumar.util';

// En orden: los pagos usan las reglas de la planificación.
const ARCHIVOS = ['planificacion', 'pagos'];

// Seguridad viene con el motor. Las demás llevan cifras de trabajo y no viajan con el código: si el archivo está en
// public/plantillas, se carga.
@Injectable({ providedIn: 'root' })
export class PlantillasService {
  private readonly procesosService = inject(ProcesosService);
  private readonly datosService = inject(DatosService);
  private readonly reglasService = inject(ReglasService);
  private readonly casosService = inject(CasosService);
  private readonly normasService = inject(NormasService);
  private readonly resultadosService = inject(ResultadosService);
  private readonly bitacoraService = inject(BitacoraService);

  async iniciar(): Promise<void> {
    const l = [seguridad(Date.now()), ...(await Promise.all(ARCHIVOS.map(traer)))];
    for (const p of l) if (p && leer<number>(clave(p), 0) < p.version) this.sumar(p);
  }

  private sumar(p: Plantilla): void {
    const cambio = this.usadas(p);
    if (!cambio) return;
    const { codigo, lista: procesos } = this.proceso(p.proceso);
    if (codigo !== p.proceso.codigo) cambio.set(p.proceso.codigo, codigo);
    const datos = sumarDatos(this.datosService.lista(), p.datos, cambio);
    const guardadas = this.reglasService.lista();
    const previas = guardadas.filter((r) => r.proceso !== codigo || tocada(r));
    const casos = { ...this.casosService.todos() };
    const reglas = sumarReglas(p, { guardadas, previas, casos, cambio });
    sumarCasos(casos, codigo, con(cambio, p.casos[p.proceso.codigo] ?? []));

    this.procesosService.cargar(procesos);
    this.datosService.cargar(datos);
    this.reglasService.cargar([...previas, ...reglas].sort((a, b) => a.codigo.localeCompare(b.codigo)));
    this.casosService.cargar(casos);
    this.normasService.sumar(p.normas ?? []);
    this.resultadosService.sumar(codigo, con(cambio, p.resultados ?? []));
    const codigos = new Set(reglas.map((r) => `/reglas/${r.codigo}`));
    const anotados = this.bitacoraService.eventos().filter((x) => !(x.sub.startsWith('ejemplo-') && codigos.has(x.url ?? '')));
    this.bitacoraService.cargar([...eventosDe(reglas), ...anotados]);
    guardar(clave(p), p.version);
  }

  // Las reglas de otros procesos que usa, con el código que tienen aquí.
  private usadas(p: Plantilla): Cambio | null {
    const cambio: Cambio = new Map();
    for (const u of p.usa ?? []) {
      const proceso = this.procesosService.lista().find((x) => limpio(x.nombre) === limpio(u.proceso));
      const suya = this.reglasService
        .lista()
        .find((r) => r.proceso === proceso?.codigo && limpio(this.reglasService.nombre(r)) === limpio(u.nombre));
      if (!suya) return null;
      if (suya.codigo !== u.codigo) cambio.set(idRegla(u.codigo), idRegla(suya.codigo));
    }
    return cambio;
  }

  // Si ya hay un proceso con ese nombre, las reglas entran en ese.
  private proceso(p: Proceso): { codigo: string; lista: Proceso[] } {
    const l = this.procesosService.lista();
    const igual = l.find((x) => limpio(x.nombre) === limpio(p.nombre));
    if (igual) {
      const categorias = [...new Set([...p.categorias, ...igual.categorias])];
      // Si nadie lo cambió a mano, también se pone al día lo que dice de sí mismo.
      const cambiado = this.bitacoraService.eventos().some((x) => x.url === `/procesos/${igual.codigo}` && !x.sub.startsWith('ejemplo-'));
      const suyo = cambiado ? igual : { ...p, codigo: igual.codigo, activo: igual.activo };
      return { codigo: igual.codigo, lista: l.map((x) => (x === igual ? { ...suyo, categorias } : x)) };
    }
    const codigo = l.some((x) => x.codigo === p.codigo) ? this.procesosService.codigoPara(p.nombre) : p.codigo;
    return { codigo, lista: [...l, { ...p, codigo }] };
  }
}

const clave = (p: Plantilla) => `plantilla:${p.id}`;

// Sin el archivo, el servidor contesta con la página de inicio en vez de un error.
async function traer(nombre: string): Promise<Plantilla | null> {
  try {
    const r = await fetch(new URL(`plantillas/${nombre}.json`, document.baseURI));
    return r.ok && r.headers.get('content-type')?.includes('json') ? ((await r.json()) as Plantilla) : null;
  } catch {
    return null;
  }
}

import { inject, Injectable } from '@angular/core';
import { borrar, guardar, leer } from '@core/almacenamiento/almacenamiento.util';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { uuid } from '@core/cripto/aleatorio.util';
import { CategoriasService } from '@features/categorias/services/categorias.service';
import { NormasService } from '@features/normas/services/normas.service';
import { LienzosService } from '@features/procesos/services/lienzos.service';
import { ProcesosService } from '@features/procesos/services/procesos.service';
import { Regla } from '@features/reglas/models/regla.model';
import { CasosService } from '@features/reglas/services/casos.service';
import { DatosService } from '@features/reglas/services/datos.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { reglasUsadas, usados } from '@features/reglas/utils/contexto.util';
import { limpio } from '@features/reglas/utils/valor.util';
import { SituacionesService } from '@features/situaciones/services/situaciones.service';

// Solo la tienen los navegadores que cargaron los ejemplos de antes.
const CON_EJEMPLOS = 'ejemplos';
const COPIA = 'quitado';
const SE_QUEDAN = ['Seguridad', 'Planificación'].map(limpio);
const FICTICIA = 'ej-';

const pedidos = (l: Regla[]) => new Set(l.flatMap((r) => r.versiones.flatMap((v) => usados(v.contenido))));

// Una sola vez: se van los procesos de ejemplo y de prueba, con sus reglas, y quedan Seguridad y Planificación.
// Todo lo que se quita se guarda antes, por si hay que traerlo de vuelta.
@Injectable({ providedIn: 'root' })
export class LimpiezaService {
  private readonly procesosService = inject(ProcesosService);
  private readonly reglasService = inject(ReglasService);
  private readonly casosService = inject(CasosService);
  private readonly datosService = inject(DatosService);
  private readonly situacionesService = inject(SituacionesService);
  private readonly normasService = inject(NormasService);
  private readonly categoriasService = inject(CategoriasService);
  private readonly lienzosService = inject(LienzosService);
  private readonly bitacoraService = inject(BitacoraService);

  iniciar(): void {
    if (!leer<number>(CON_EJEMPLOS, 0)) return;
    const quedan = this.procesosQueQuedan();
    const [procesos, sinProceso] = partir(this.procesosService.lista(), (p) => quedan.has(p.codigo));
    const [reglas, sinRegla] = partir(this.reglasService.lista(), (r) => quedan.has(r.proceso));

    const [usa, usaba] = [pedidos(reglas), pedidos(sinRegla)];
    const [datos, sinDato] = partir(this.datosService.lista(), (d) => usa.has(d.id) || !usaba.has(d.id));
    const fuera = new Set([...sinProceso.map((p) => p.codigo), ...sinRegla.map((r) => r.codigo)]);
    const [casos, sinCasos] = partir(Object.entries(this.casosService.todos()), ([c]) => !fuera.has(c));
    const agrupan = (ps: typeof procesos, rs: Regla[]) =>
      new Set([...ps.flatMap((p) => p.categorias), ...rs.flatMap((r) => r.versiones.map((v) => v.contenido.categoria))]);
    const [agrupa, agrupaba] = [agrupan(procesos, reglas), agrupan(sinProceso, sinRegla)];
    const [categorias, sinCategoria] = partir(this.categoriasService.lista(), (c) => agrupa.has(c.nombre) || !agrupaba.has(c.nombre));
    const citas = [...procesos.map((p) => p.sustento), ...reglas.flatMap((r) => r.versiones.map((v) => v.contenido.sustento))].join('\n');
    const [normas, sinNorma] = partir(
      this.normasService.lista(),
      (n) => !n.id.startsWith(FICTICIA) || !!n.archivos?.length || citas.includes(n.nombre),
    );
    // Las situaciones se quedan, pero sin los lugares y lotes inventados en los que estaban activas.
    const antes = this.situacionesService.lista();
    const situaciones = antes.map((s) => ({ ...s, activaciones: s.activaciones.filter((a) => !a.activada.sub.startsWith('ejemplo-')) }));
    const idas = new Set([...sinRegla.map((r) => `/reglas/${r.codigo}`), ...sinProceso.map((p) => `/procesos/${p.codigo}`)]);
    const urls = new Set([...idas, ...antes.map((s) => `/situaciones/${s.id}`)]);
    const eventos = this.bitacoraService
      .eventos()
      .filter((x) => !(x.sub.startsWith('ejemplo-') && urls.has(x.url ?? '')))
      // Lo que hizo una persona se queda escrito, pero ya no lleva a la regla: otra puede tomar ese código.
      .map((x) => (idas.has(x.url ?? '') ? { ...x, url: undefined } : x));

    try {
      guardar(COPIA, {
        procesos: sinProceso,
        reglas: sinRegla,
        datos: sinDato,
        casos: Object.fromEntries(sinCasos),
        categorias: sinCategoria,
        normas: sinNorma,
        situaciones: antes,
      });
    } catch {
      // Sin lugar para la copia no se quita nada.
      return;
    }
    this.procesosService.cargar(procesos);
    this.reglasService.cargar(reglas);
    this.datosService.cargar(datos);
    this.casosService.cargar(Object.fromEntries(casos));
    this.categoriasService.fijar(categorias);
    if (sinNorma.length) this.normasService.cargar(normas);
    this.situacionesService.cargar(situaciones);
    sinProceso.forEach((p) => this.lienzosService.quitar(p.codigo));
    if (sinProceso.length) {
      const nombres = new Intl.ListFormat('es').format(sinProceso.map((p) => p.nombre));
      const detalle = `Se quitaron ${nombres}, con ${sinRegla.length} reglas.`;
      eventos.push({
        id: uuid(),
        t: Date.now(),
        actor: 'Motor de reglas',
        sub: 'motor',
        accion: 'desactivar',
        objeto: 'Procesos de ejemplo',
        detalle,
      });
    }
    this.bitacoraService.cargar(eventos);
    borrar(CON_EJEMPLOS);
  }

  // Si una regla que se queda se apoya en la de otro proceso, ese también se queda.
  private procesosQueQuedan(): Set<string> {
    const l = this.procesosService.lista().filter((p) => SE_QUEDAN.includes(limpio(p.nombre)));
    const quedan = new Set(l.map((p) => p.codigo));
    const reglas = this.reglasService.lista();
    for (const codigo of quedan)
      for (const r of reglas.filter((x) => x.proceso === codigo))
        for (const otra of r.versiones.flatMap((v) => reglasUsadas(v.contenido))) {
          const suyo = reglas.find((x) => x.codigo === otra)?.proceso;
          if (suyo) quedan.add(suyo);
        }
    return quedan;
  }
}

function partir<T>(l: T[], va: (x: T) => boolean): [si: T[], no: T[]] {
  return [l.filter(va), l.filter((x) => !va(x))];
}

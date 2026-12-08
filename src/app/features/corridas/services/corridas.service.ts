import { inject, Injectable } from '@angular/core';
import { ProcesosService } from '@features/procesos/services/procesos.service';
import { Dato } from '@features/reglas/models/dato.model';
import { Regla, VersionRegla } from '@features/reglas/models/regla.model';
import { DatosService } from '@features/reglas/services/datos.service';
import { DondeService } from '@features/reglas/services/donde.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { datosPedidos, SITUACION, UNE } from '@features/reglas/utils/contexto.util';
import { evaluar } from '@features/reglas/utils/evaluar.util';
import { fechaCorta, textoValor } from '@features/reglas/utils/valor.util';
import { enUso, principal, regia } from '@features/reglas/utils/version.util';
import { PasoCorrida, ReglaCorrida, RespuestaCorrida } from '../models/corrida.model';

const LISTA = new Intl.ListFormat('es');
const CABEN = 3;

const decir = (l: string[]) => (l.length > CABEN ? `Faltan ${l.length} datos` : `Falta ${LISTA.format(l)}`);

// Un proceso de principio a fin: todas sus reglas, una tras otra, con el mismo caso.
@Injectable({ providedIn: 'root' })
export class CorridasService {
  private readonly procesosService = inject(ProcesosService);
  private readonly reglasService = inject(ReglasService);
  private readonly datosService = inject(DatosService);
  private readonly dondeService = inject(DondeService);

  pasos(proceso: string): PasoCorrida[] {
    const reglas = this.reglasService
      .deProceso(proceso)
      .filter((r) => r.activa)
      .map((r) => this.armar(r));
    const categorias = [...(this.procesosService.proceso(proceso)?.categorias ?? []), ...reglas.map((r) => r.contenido.categoria)];
    const vistos = new Set<string>();
    return [...new Set(categorias)].flatMap((nombre) => {
      const suyas = reglas.filter((r) => r.contenido.categoria === nombre);
      if (!suyas.length) return [];
      const pide = new Map(suyas.flatMap((r) => r.pide).map((d) => [d.id, d]));
      const campos = [...pide.values()].filter((d) => !vistos.has(d.id));
      campos.forEach((d) => vistos.add(d.id));
      return [{ nombre: nombre || 'Otras reglas', reglas: suyas, campos }];
    });
  }

  // Una celda vacía de una columna que sí vino no es un dato que falte: no le toca.
  responder(regla: ReglaCorrida, datos: Record<string, string>, vienen: string[] = []): RespuestaCorrida {
    const r = this.reglasService.regla(regla.codigo)!;
    const { manda } = regla.contenido;
    const dia = manda ? datos[manda] : '';
    const faltan = regla.pide.filter((d) => !datos[d.id] && !vienen.includes(d.id)).map((d) => d.nombre);
    // Sin nada del caso, lo que responde por defecto no dice nada.
    if (faltan.length && faltan.length === regla.pide.length) return nada(decir(faltan));
    if (manda && !dia) return nada(`Falta ${this.datosService.dato(manda)?.nombre}`);
    // Lo que todavía no se publica también se corre.
    const v = dia && publicadas(r).length ? regia(r, dia) : principal(r, this.reglasService.hoy());
    if (!v) return nada(`Ninguna versión regía el ${fechaCorta(dia)}`);
    const situacion = this.dondeService.activas(datos, regla.previstas).join(UNE);
    const x = evaluar(v.contenido, { ...datos, [SITUACION]: situacion }, this.reglasService.fuente, {
      vistas: [regla.codigo],
      ...(dia ? { dia } : {}),
    });
    const falta = x.valor ? '' : faltan.length && !x.falta.startsWith('Falta') ? decir(faltan) : x.falta;
    return {
      texto: textoValor(v.contenido.salida, x.valor) || falta || 'No califica',
      valor: x.valor,
      mensaje: x.mensaje,
      falta,
      version: manda ? v.n : null,
    };
  }

  private armar(r: Regla): ReglaCorrida {
    const v = principal(r, this.reglasService.hoy());
    const todas = [...new Set<VersionRegla>([v, ...(v.contenido.manda ? publicadas(r) : [])])].map((x) => x.contenido);
    const previstas = this.dondeService.previstas(todas, [r.codigo]);
    const ids = new Set(todas.flatMap((c) => datosPedidos(c, this.reglasService.fuente, [r.codigo])));
    const datos = [...ids].filter((id) => id !== SITUACION).map(this.datosService.dato);
    const donde = this.dondeService.campos(previstas, this.dondeService.habiles(todas, [r.codigo]));
    return { codigo: r.codigo, contenido: v.contenido, pide: [...donde, ...datos.filter((d): d is Dato => !!d)], previstas };
  }
}

const publicadas = (r: Regla) => enUso(r).filter((v) => v.estado === 'publicada');

const nada = (falta: string): RespuestaCorrida => ({ texto: falta, valor: '', mensaje: '', falta, version: null });

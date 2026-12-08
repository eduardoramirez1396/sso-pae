import { computed, inject, Injectable, signal } from '@angular/core';
import { LUGAR } from '@features/alcances/data/alcances.data';
import { AlcancesService } from '@features/alcances/services/alcances.service';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { SituacionesService } from '@features/situaciones/services/situaciones.service';
import { ResultadoCaso } from '../models/caso.model';
import { Dato } from '../models/dato.model';
import { ContenidoRegla, VersionRegla } from '../models/regla.model';
import { cuentaHabiles, datosPedidos, idDonde, SITUACION, situacionesPrevistas, UNE } from '../utils/contexto.util';
import { evaluar, sinValor } from '../utils/evaluar.util';
import { fechaCorta, textoValor } from '../utils/valor.util';
import { enUso, regia, vigente } from '../utils/version.util';
import { DatosService } from './datos.service';
import { EditorReglaStore } from './editor-regla.store';
import { ReglasService } from './reglas.service';

export interface Respuesta {
  r: ResultadoCaso;
  // La versión que respondió: no siempre es la que se está viendo.
  n: number;
  contenido: ContenidoRegla;
  // Qué versión le toca por su fecha, si es otra.
  nota: string;
}

// Qué hay que mandar para probar la regla que se está viendo, y qué responde.
@Injectable()
export class PruebaReglaStore {
  private readonly editor = inject(EditorReglaStore);
  private readonly datosService = inject(DatosService);
  private readonly reglasService = inject(ReglasService);
  private readonly situacionesService = inject(SituacionesService);
  private readonly alcancesService = inject(AlcancesService);
  private readonly catalogosService = inject(CatalogosService);

  // Al comparar con lo que rige hoy se piden también los datos de esa versión.
  readonly compara = signal(false);
  // La versión que rige hoy, si es otra. Con una fecha que manda, lo publicado ya responde igual.
  readonly deHoy = computed(() => {
    const v = this.editor.version()!;
    const x = vigente(this.editor.regla()!, this.reglasService.hoy());
    return x && x !== v && !(v.estado === 'publicada' && v.contenido.manda) ? x : undefined;
  });

  // Con una fecha que manda, un caso puede caer en una versión anterior.
  private readonly contenidos = computed<ContenidoRegla[]>(() => {
    const c = this.editor.contenido();
    const hoy = this.compara() ? this.deHoy()?.contenido : undefined;
    const otras = c.manda || hoy?.manda ? enUso(this.editor.regla()!).filter((v) => v.estado === 'publicada') : [];
    return [c, ...(hoy ? [hoy] : []), ...otras.map((v) => v.contenido)];
  });

  private enTodos<T>(fn: (c: ContenidoRegla) => T[]): T[] {
    return [...new Set(this.contenidos().flatMap(fn))];
  }

  private readonly sinElla = computed(() => [this.editor.codigo()]);

  // Solo se piden los datos que usa la regla y los de aquellas en las que se apoya.
  readonly datos = computed<Dato[]>(() =>
    this.enTodos((c) => datosPedidos(c, this.reglasService.fuente, this.sinElla()))
      .filter((id) => id !== SITUACION)
      .map(this.datosService.dato)
      .filter((d): d is Dato => !!d),
  );
  readonly previstas = computed(() => {
    const l = new Set(this.enTodos((c) => situacionesPrevistas(c, this.reglasService.fuente, this.sinElla())));
    return this.situacionesService.lista().filter((s) => l.has(s.nombre));
  });
  readonly habiles = computed(() => this.contenidos().some((c) => cuentaHabiles(c, this.reglasService.fuente, this.sinElla())));
  readonly donde = computed<Dato[]>(() => {
    const l = new Set(this.previstas().map((s) => s.alcance));
    if (this.habiles()) l.add(LUGAR);
    return this.alcancesService
      .lista()
      .filter((a) => l.has(a.id))
      .map((a): Dato =>
        a.id === LUGAR
          ? { id: idDonde(a.id), nombre: a.dato, tipo: 'lista', opciones: this.catalogosService.territorios() }
          : { id: idDonde(a.id), nombre: a.dato, tipo: 'texto' },
      );
  });
  readonly campos = computed(() => [...this.donde(), ...this.datos()]);

  // Las que hoy están activas para el lugar, el lote, el proveedor o el colegio de este caso.
  activas(datos: Record<string, string>): string[] {
    const l = this.situacionesService.deCaso(
      Object.fromEntries(this.alcancesService.lista().map((a) => [a.id, datos[idDonde(a.id)] ?? ''])),
    );
    return l.filter((s) => this.previstas().some((x) => x.nombre === s));
  }

  responder(datos: Record<string, string>, pasan: string[]): Respuesta {
    const v = this.editor.version()!;
    const con = { contenido: this.editor.contenido(), n: v.n };
    const { manda } = con.contenido;
    if (!manda) return { ...con, r: this.evaluar(con.contenido, datos, pasan), nota: '' };
    const dia = datos[manda];
    if (!dia) return { ...con, r: this.sinFecha(manda), nota: '' };
    const suya = regia(this.editor.regla()!, dia);
    // Lo que todavía no se publica se prueba siempre, aunque a ese caso no le vaya a tocar.
    if (v.estado !== 'publicada') {
      const sigue = suya && dia < (con.contenido.desde || this.reglasService.hoy());
      return {
        ...con,
        r: this.evaluar(con.contenido, datos, pasan, dia),
        nota: sigue ? `Por su fecha, seguirá con la versión ${suya.n}` : '',
      };
    }
    if (!suya) return { ...con, r: this.sinRegir(dia), nota: '' };
    return this.deVersion(suya, datos, pasan, dia, suya.n === v.n ? '' : `Versión ${suya.n}, la que regía el ${fechaCorta(dia)}`);
  }

  // Lo que el caso recibe hoy y lo que recibirá cuando se publique lo que se está viendo.
  comparar(datos: Record<string, string>, pasan: string[]): { hoy?: Respuesta; ahora: Respuesta } {
    const x = this.deHoy();
    const ahora = this.responder(datos, pasan);
    if (!x) return { ahora };
    const hoy = this.enHoy(x, datos, pasan);
    const { manda, desde } = this.editor.contenido();
    const dia = datos[manda ?? ''];
    if (!dia || dia >= (desde || this.reglasService.hoy())) return { hoy, ahora };
    // Por su fecha, a este caso no le toca el cambio.
    const suya = regia(this.editor.regla()!, dia);
    return { hoy, ahora: suya ? this.deVersion(suya, datos, pasan, dia) : { ...ahora, r: this.sinRegir(dia) } };
  }

  texto({ r, contenido }: Pick<Respuesta, 'r' | 'contenido'>): string {
    return textoValor(contenido.salida, r.valor) || (r.falta ? 'Falta un dato' : r.califica ? 'Sin valor' : 'No califica');
  }

  private enHoy(v: VersionRegla, datos: Record<string, string>, pasan: string[]): Respuesta {
    const { manda } = v.contenido;
    if (!manda) return this.deVersion(v, datos, pasan);
    const dia = datos[manda];
    const suya = dia ? regia(this.editor.regla()!, dia) : undefined;
    if (suya) return this.deVersion(suya, datos, pasan, dia);
    return { contenido: v.contenido, n: v.n, r: dia ? this.sinRegir(dia) : this.sinFecha(manda), nota: '' };
  }

  private readonly sinFecha = (manda: string) => sinValor(`Falta ${this.datosService.dato(manda)?.nombre}`);
  private readonly sinRegir = (dia: string) => sinValor(`Ninguna versión regía el ${fechaCorta(dia)}`);

  private deVersion(v: VersionRegla, datos: Record<string, string>, pasan: string[], dia?: string, nota = ''): Respuesta {
    return { contenido: v.contenido, n: v.n, r: this.evaluar(v.contenido, datos, pasan, dia), nota };
  }

  private evaluar(c: ContenidoRegla, datos: Record<string, string>, pasan: string[], dia?: string): ResultadoCaso {
    return evaluar(c, { ...datos, [SITUACION]: pasan.join(UNE) }, this.reglasService.fuente, { vistas: this.sinElla(), dia });
  }
}

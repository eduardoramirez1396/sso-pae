import { inject, Injectable } from '@angular/core';
import { Almacen } from '@core/almacenamiento/almacen';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { cambiosDe } from '@core/auditoria/cambios.util';
import { AccionEvento, Cambio } from '@core/auditoria/evento.model';
import { uuid } from '@core/cripto/aleatorio.util';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Dato } from '@features/reglas/models/dato.model';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { buscarEn } from '@features/reglas/utils/contexto.util';
import { limpio } from '@features/reglas/utils/valor.util';
import { textoCatalogo } from '@shared/utils/texto.util';
import { DatosResultado, Resultado } from '../models/resultado.model';

// Qué tablas salen de la corrida de cada proceso.
@Injectable({ providedIn: 'root' })
export class ResultadosService {
  private readonly sesionService = inject(SesionService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly reglasService = inject(ReglasService);
  private readonly almacen = new Almacen<Record<string, Resultado[]>>('resultados', () => ({}));

  // Un dato del archivo o lo que respondió una regla.
  readonly columna: (id: string) => Dato | undefined = buscarEn([], this.reglasService.fuente);

  de(proceso: string): Resultado[] {
    return this.almacen.valor()[proceso] ?? [];
  }

  resultado(proceso: string, id: string): Resultado | undefined {
    return this.de(proceso).find((r) => r.id === id);
  }

  errorNombre(proceso: string, nombre: string, propio = ''): string {
    const n = limpio(nombre);
    if (n.length < 3) return 'Escribe al menos 3 letras.';
    return this.de(proceso).some((r) => r.id !== propio && limpio(r.nombre) === n) ? 'Ya hay un resultado con ese nombre.' : '';
  }

  crear(proceso: string, d: DatosResultado): Resultado {
    this.sesionService.exigir('REG/PRO/MOD');
    const r: Resultado = { id: uuid(), ...this.revisado(proceso, d) };
    this.fijar(proceso, [...this.de(proceso), r]);
    this.registrar('crear', proceso, r, 'Creó el resultado.');
    return r;
  }

  cambiar(proceso: string, id: string, d: DatosResultado): void {
    this.sesionService.exigir('REG/PRO/MOD');
    const antes = this.resultado(proceso, id);
    if (!antes) throw new Error('Ese resultado ya no existe.');
    const nuevo: Resultado = { id, ...this.revisado(proceso, d, id) };
    const nombres = (l: string[]) => l.map((x) => this.columna(x)?.nombre ?? x).join(', ');
    const solo = ({ solo: s }: Resultado) => (s ? `${nombres([s.dato])}: ${s.valores.join(', ')}` : '');
    const cambios = cambiosDe([
      ['Nombre', antes.nombre, nuevo.nombre],
      ['Una fila por cada', nombres(antes.por), nombres(nuevo.por)],
      ['Suma', nombres(antes.suma), nombres(nuevo.suma)],
      ['Cada fila del archivo es', antes.cuenta, nuevo.cuenta],
      ['Solo entran', solo(antes), solo(nuevo)],
    ]);
    if (!cambios.length) return;
    this.fijar(
      proceso,
      this.de(proceso).map((r) => (r.id === id ? nuevo : r)),
    );
    this.registrar('cambiar', proceso, nuevo, '', cambios);
  }

  quitar(proceso: string, id: string): void {
    this.sesionService.exigir('REG/PRO/MOD');
    const r = this.resultado(proceso, id);
    if (!r) return;
    this.fijar(
      proceso,
      this.de(proceso).filter((x) => x !== r),
    );
    this.registrar('descartar', proceso, r, 'Quitó el resultado.');
  }

  // Los de una plantilla. El que ya está se queda como lo dejaron.
  sumar(proceso: string, l: Resultado[]): void {
    const nuevos = l.filter((r) => !this.resultado(proceso, r.id) && !this.errorNombre(proceso, r.nombre));
    if (nuevos.length) this.fijar(proceso, [...this.de(proceso), ...nuevos]);
  }

  private revisado(proceso: string, d: DatosResultado, propio = ''): DatosResultado {
    const error = this.errorNombre(proceso, d.nombre, propio);
    if (error) throw new Error(error);
    if (!d.por.length) throw new Error('Elige por qué se juntan las filas.');
    return {
      nombre: textoCatalogo(d.nombre).slice(0, 60),
      por: d.por,
      suma: d.suma,
      cuenta: textoCatalogo(d.cuenta).slice(0, 30) || 'Filas',
      ...(d.solo?.dato && d.solo.valores.length ? { solo: d.solo } : {}),
    };
  }

  private fijar(proceso: string, l: Resultado[]): void {
    this.almacen.fijar({ ...this.almacen.valor(), [proceso]: l });
  }

  private registrar(accion: AccionEvento, proceso: string, r: Resultado, detalle: string, cambios?: Cambio[]): void {
    this.bitacoraService.registrar({
      accion,
      objeto: `Resultado ${r.nombre}`,
      url: `/procesos/${proceso}`,
      detalle,
      ...(cambios ? { cambios } : {}),
    });
  }
}

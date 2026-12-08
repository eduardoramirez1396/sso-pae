import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { Dato } from '@features/reglas/models/dato.model';
import { codigoRegla, usados } from '@features/reglas/utils/contexto.util';
import { aNumero, conMiles, limpio } from '@features/reglas/utils/valor.util';
import { Resultado } from '@features/resultados/models/resultado.model';
import { ResultadosService } from '@features/resultados/services/resultados.service';
import { celda, Grupo, juntar, sumaEscrita } from '@features/resultados/utils/juntar.util';
import { Icono } from '@shared/ui/icono/icono';
import { Columna } from '@shared/ui/tabla/columna.model';
import { Tabla } from '@shared/ui/tabla/tabla';
import { columnasDe, CorridaHojaStore } from '../../services/corrida-hoja.store';
import { ColumnasDatos } from '../columnas-datos/columnas-datos';

const LISTA = new Intl.ListFormat('es');
// Días de atención ya dice que son días.
const titulo = (d: Dato) => (d.unidad && !limpio(d.nombre).includes(limpio(d.unidad)) ? `${d.nombre} (${d.unidad})` : d.nombre);
const iguales = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((x, k) => x === b[k]);

// La tabla que sale de la corrida. Al abrir una fila se ven los casos que la forman.
@Component({
  selector: 'app-detalle-resultado',
  imports: [ColumnasDatos, Icono, RouterLink, Tabla],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  templateUrl: './detalle-resultado.html',
})
export class DetalleResultado {
  protected readonly corrida = inject(CorridaHojaStore);
  private readonly resultadosService = inject(ResultadosService);
  private readonly sesionService = inject(SesionService);
  private readonly router = inject(Router);

  readonly resultado = input.required<Resultado>();

  protected readonly codigo = codigoRegla;
  protected readonly miles = (n: number) => conMiles(String(n));
  protected readonly edita = computed(() => this.sesionService.puede('REG/PRO/MOD'));
  private readonly propios = computed(() => this.corrida.datosDeResultado(this.resultado()));
  // También la fecha con la que cada regla elige su versión: sin ella no responde ninguna.
  protected readonly datos = computed(() => {
    const codigos = new Set(columnasDe(this.resultado()).map(codigoRegla));
    const fechas = this.corrida.reglas().flatMap((r) => (codigos.has(r.codigo) ? r.pide.filter((d) => d.id === r.contenido.manda) : []));
    return [...new Map([...this.propios(), ...fechas].map((d) => [d.id, d])).values()];
  });
  protected readonly faltan = computed(() => LISTA.format(this.propios().flatMap((d) => (this.corrida.origen(d.id) ? [] : [d.nombre]))));
  protected readonly repite = computed(() => this.corrida.repite(this.resultado()));

  private readonly por = computed(() => this.resultado().por.flatMap((id) => this.resultadosService.columna(id) ?? []));
  // En el celular solo entra una: la que mejor dice de qué es la fila.
  private readonly enCelular = computed(() =>
    this.por()
      .slice(0, 3)
      .map((d) => !d.varias && d.tipo !== 'numero')
      .lastIndexOf(true),
  );
  private readonly suma = computed(() => this.resultado().suma.flatMap((id) => this.resultadosService.columna(id) ?? []));
  // Se vuelve a sumar solo si cambió algo que usa, no con cada regla que termina.
  private readonly fuentes = computed(() => [this.corrida.hoja(), ...columnasDe(this.resultado()).map((id) => this.corrida.origen(id))], {
    equal: iguales,
  });
  protected readonly listo = computed(() => this.fuentes().every((x) => x !== undefined));
  protected readonly hecho = computed(() => {
    if (!this.listo() || this.repite()) return null;
    const { solo } = this.resultado();
    const lee = solo && this.corrida.lector(solo.dato);
    return juntar(
      this.corrida.filas().length,
      (k) => !lee || solo!.valores.includes(lee(k)),
      this.por().map((d) => this.corrida.lector(d.id)),
      this.suma().map((d) => this.corrida.lector(d.id)),
    );
  });

  protected readonly totales = computed(() => {
    const h = this.hecho();
    if (!h) return [];
    return [
      { t: this.resultado().cuenta, v: this.miles(h.entran), u: '' },
      ...this.suma().map((d, i) => ({ t: d.nombre, v: sumaEscrita(d, h.sumas[i]), u: d.unidad ?? '' })),
    ];
  });
  protected readonly fuera = computed(() => {
    const h = this.hecho();
    const { solo } = this.resultado();
    const n = h && solo ? this.corrida.filas().length - h.entran : 0;
    if (!n) return '';
    const d = this.resultadosService.columna(solo!.dato);
    // Si no entró ninguna, suele ser porque esa regla no les respondió.
    const regla = h!.entran ? undefined : this.corrida.hechas().get(codigoRegla(solo!.dato));
    const falta = regla?.respuestas.every((x) => !x.valor) ? regla.resumen[0]?.texto : '';
    if (falta) return `No entra ninguna fila. ${d?.nombre}: ${falta}.`;
    return `${this.miles(n)} ${n === 1 ? 'fila no entra' : 'filas no entran'}: ${d?.nombre} no es ${LISTA.format(solo!.valores)}.`;
  });
  // A cuántas no les salió lo que se suma, y dónde ver por qué.
  protected readonly sin = computed(() => {
    const h = this.hecho();
    if (!h) return [];
    return this.suma().flatMap((d, i) => (h.sin[i] ? [{ id: d.id, t: `A ${this.miles(h.sin[i])} no les salió ${d.nombre}.` }] : []));
  });

  protected readonly columnas = computed<Columna<Grupo>[]>(() => [
    ...this.por().map((d, i): Columna<Grupo> => ({
      id: d.id,
      titulo: titulo(d),
      valor: (g) => celda(d, g.por[i]),
      larga: !!d.varias,
      movil: i === Math.max(0, this.enCelular()),
      ...(d.tipo === 'numero' ? { numero: true, orden: (g: Grupo) => aNumero(g.por[i]) || 0, exporta: (g: Grupo) => g.por[i] } : {}),
    })),
    {
      id: 'cuenta',
      titulo: this.resultado().cuenta,
      valor: (g) => this.miles(g.filas.length),
      orden: (g) => g.filas.length,
      exporta: (g) => String(g.filas.length),
      numero: true,
    },
    ...this.suma().map((d, i): Columna<Grupo> => ({
      id: `suma:${d.id}`,
      // La unidad ya está arriba, en el total.
      titulo: d.nombre,
      valor: (g) => sumaEscrita(d, g.sumas[i]),
      orden: (g) => g.sumas[i],
      exporta: (g) => sumaEscrita(d, g.sumas[i]).replaceAll(',', ''),
      numero: true,
      movil: i === this.suma().length - 1,
    })),
  ]);
  protected readonly idGrupo = (g: Grupo) => `${this.resultado().id}:${g.filas[0]}`;

  protected readonly abierto = computed(() => this.hecho()?.grupos.find((g) => this.idGrupo(g) === this.corrida.abierta()) ?? null);
  protected readonly nombre = computed(() =>
    (this.abierto()?.por ?? [])
      .map((v, i) => celda(this.por()[i], v))
      .filter((t) => t.length < 60)
      .slice(0, 4)
      .join(' · '),
  );
  // De cada caso: con qué se hizo la cuenta y cuánto salió.
  protected readonly columnasCaso = computed<Columna<number>[]>(() => {
    const fijas = new Set([...this.resultado().por, this.resultado().solo?.dato]);
    const ids = this.resultado().suma.flatMap((id) => {
      const r = this.corrida.reglas().find((x) => x.codigo === codigoRegla(id));
      const propias = new Set(r?.contenido.formulas.map((f) => f.id));
      return [...(r ? usados(r.contenido).filter((x) => !propias.has(x) && x !== r.contenido.manda) : []), id];
    });
    const l = [...new Set(ids)].filter((id) => !fijas.has(id) && this.corrida.origen(id));
    return [
      { id: 'caso', titulo: 'Caso', valor: (k) => this.corrida.nombre(k), sub: (k) => `Fila ${this.miles(k + 1)}`, orden: (k) => k },
      ...l.flatMap((id): Columna<number>[] => {
        const d = this.resultadosService.columna(id);
        if (!d) return [];
        const lee = this.corrida.lector(id);
        const numero = d.tipo === 'numero';
        return [
          {
            id,
            titulo: titulo(d),
            valor: (k) => celda(d, lee(k)),
            movil: id === ids.at(-1),
            ...(numero ? { numero, orden: (k: number) => aNumero(lee(k)) || 0, exporta: (k: number) => lee(k) } : {}),
          },
        ];
      }),
    ];
  });
  protected readonly idCaso = (k: number) => String(k);

  // Se abre en la última regla que se suma, donde se ve paso a paso de dónde salió.
  protected ver(k: number): void {
    const codigo = this.resultado().suma.map(codigoRegla).filter(Boolean).at(-1);
    const r = this.corrida.reglas().find((x) => x.codigo === codigo);
    if (r) void this.router.navigate(['/reglas', r.codigo], { queryParams: { caso: this.corrida.comoCaso(r, k) } });
  }
}

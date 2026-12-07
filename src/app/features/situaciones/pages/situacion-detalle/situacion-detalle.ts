import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { fechaHora } from '@core/tiempo/fechas.util';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { buscarEn, SITUACION } from '@features/reglas/utils/contexto.util';
import { textoCondicion, textoToma } from '@features/reglas/utils/describir.util';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { principal } from '@features/reglas/utils/version.util';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { SituacionesService } from '../../services/situaciones.service';
import { enCurso, estadoActivacion, ESTADOS, textoAmbitos, textoPeriodo } from '../../utils/situacion.util';

@Component({
  selector: 'app-situacion-detalle',
  imports: [Encabezado, Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './situacion-detalle.html',
})
export class SituacionDetalle {
  private readonly situacionesService = inject(SituacionesService);
  private readonly reglasService = inject(ReglasService);
  private readonly sesionService = inject(SesionService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly actual = computed(() => this.situacionesService.situacion(this.id()));
  private readonly hoy = this.situacionesService.hoy;
  protected readonly edita = computed(() => this.sesionService.puede('REG/REG/MOD'));
  protected readonly activa = computed(() => this.sesionService.puede('REG/REG/PUB'));
  protected readonly curso = computed(() => {
    const a = this.actual() && enCurso(this.actual()!, this.hoy());
    return a && { a, estado: estadoActivacion(a, this.hoy()), donde: textoAmbitos(a), cuando: textoPeriodo(a) };
  });

  private readonly directas = computed(() => (this.actual() ? this.reglasService.conSituacion(this.actual()!.nombre) : []));
  protected readonly tambien = computed(() =>
    this.reglasService.arrastradas(this.directas()).map((r) => ({ codigo: r.codigo, nombre: this.reglasService.nombre(r) })),
  );
  // Qué hace cada regla solo en esta situación.
  protected readonly reglas = computed(() => {
    const s = this.actual();
    if (!s) return [];
    return this.directas().map((r) => {
      const v = principal(r, this.hoy());
      const c = v.contenido;
      const buscar = buscarEn(c.formulas, this.reglasService.fuente);
      return {
        codigo: r.codigo,
        nombre: c.nombre,
        salida: c.salida.nombre,
        publicada: v.estado === 'publicada',
        items: c.items
          .filter((i) => i.condiciones.some((x) => x.dato === SITUACION && x.valores.includes(s.nombre)))
          .map((i) => ({
            id: i.id,
            // Si basta una condición, la situación sola ya alcanza.
            si:
              i.union === 'o'
                ? ''
                : i.condiciones
                    .filter((x) => x.dato !== SITUACION)
                    .map((x) => textoCondicion(x, buscar))
                    .join(' y '),
            toma: textoToma(c, i),
          })),
      };
    });
  });
  protected readonly historial = computed(() =>
    (this.actual()?.activaciones ?? []).map((a) => ({
      id: a.id,
      donde: textoAmbitos(a),
      cuando: textoPeriodo(a),
      sustento: a.sustento,
      estado: ESTADOS[estadoActivacion(a, this.hoy())],
      quien: `Activada por ${a.activada.por}, ${fechaHora(a.activada.t)}`,
      fin: a.terminada ? `Terminada por ${a.terminada.por}, ${fechaHora(a.terminada.t)}. ${a.terminada.motivo}` : '',
    })),
  );

  constructor() {
    effect(() => {
      const s = this.actual();
      if (s) this.interfazService.fijar(s.nombre, [{ t: 'Situaciones', url: '/situaciones' }, { t: s.nombre }]);
      else void this.router.navigate(['/situaciones'], { replaceUrl: true });
    });
  }
}

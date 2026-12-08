import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { HistorialCambios } from '@features/bitacora/components/historial-cambios/historial-cambios';
import { AMBITO_NACIONAL } from '@features/catalogos/data/ambito.data';
import { LUGAR } from '@features/alcances/data/alcances.data';
import { AlcancesService } from '@features/alcances/services/alcances.service';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { ProcesosService } from '@features/procesos/services/procesos.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { buscarEn, SITUACION } from '@features/reglas/utils/contexto.util';
import { textoCondicion, textoToma } from '@features/reglas/utils/describir.util';
import { principal, ultima } from '@features/reglas/utils/version.util';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { SituacionesService } from '../../services/situaciones.service';
import { activasDe, conMayuscula, enCurso, estadoActivacion, ESTADOS, textoDonde, textoPeriodo } from '../../utils/situacion.util';

@Component({
  selector: 'app-situacion-detalle',
  imports: [Encabezado, HistorialCambios, Icono, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './situacion-detalle.html',
})
export class SituacionDetalle {
  private readonly situacionesService = inject(SituacionesService);
  private readonly alcancesService = inject(AlcancesService);
  private readonly reglasService = inject(ReglasService);
  private readonly procesosService = inject(ProcesosService);
  private readonly sesionService = inject(SesionService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly actual = computed(() => this.situacionesService.situacion(this.id()));
  protected readonly def = computed(() => this.alcancesService.de(this.actual()?.alcance ?? LUGAR));
  private readonly hoy = this.situacionesService.hoy;
  protected readonly edita = computed(() => this.sesionService.puede('REG/REG/MOD'));
  protected readonly activa = computed(() => this.sesionService.puede('REG/REG/PUB'));
  protected readonly curso = computed(() => (this.actual() ? enCurso(this.actual()!, this.hoy()) : []));
  protected readonly nacional = computed(() => this.def().id === LUGAR && this.curso().some((a) => a.ambitos.includes(AMBITO_NACIONAL)));
  protected readonly dondeAhora = computed(() => {
    const s = this.actual();
    if (!s) return '';
    const ya = activasDe(s, this.hoy());
    return ya.length ? `Activa ${this.situacionesService.donde(s, ya)}` : `Programada ${this.situacionesService.donde(s, this.curso())}`;
  });

  private readonly directas = computed(() => (this.actual() ? this.reglasService.conSituacion(this.actual()!.nombre) : []));
  protected readonly tambien = computed(() =>
    this.reglasService.arrastradas(this.directas()).map((r) => ({ codigo: r.codigo, nombre: this.reglasService.nombre(r) })),
  );
  protected readonly otras = computed<OpcionSelector[]>(() => {
    const ya = new Set(this.directas());
    return this.reglasService
      .lista()
      .filter((r) => r.activa && !ya.has(r))
      .map((r) => ({
        valor: r.codigo,
        etiqueta: this.reglasService.nombre(r),
        detalle: this.reglasService.errorTocar(r.codigo) || r.codigo,
        grupo: this.procesosService.proceso(r.proceso)?.nombre,
        ...(this.reglasService.errorTocar(r.codigo) ? { bloqueo: this.reglasService.errorTocar(r.codigo) } : {}),
      }));
  });
  // Qué hace cada regla solo en esta situación. Si hay un borrador que la agrega, se ve el borrador.
  protected readonly reglas = computed(() => {
    const s = this.actual();
    if (!s) return [];
    return this.directas().map((r) => {
      const propios = (v: ReturnType<typeof ultima>) =>
        v.contenido.items.filter((i) => i.condiciones.some((x) => x.dato === SITUACION && x.valores.includes(s.nombre)));
      const rige = principal(r, this.hoy());
      const v = propios(rige).length ? rige : ultima(r);
      const c = v.contenido;
      const buscar = buscarEn(c.formulas, this.reglasService.fuente);
      return {
        codigo: r.codigo,
        nombre: c.nombre,
        salida: c.salida.nombre,
        publicada: v.estado === 'publicada',
        items: propios(v).map((i, k) => ({
          id: i.id,
          todos: k ? 'En los demás casos' : 'En todos los casos',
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
  protected readonly veces = computed(() => {
    const s = this.actual();
    if (!s) return [];
    return s.activaciones
      .map((a) => ({
        id: a.id,
        donde: conMayuscula(textoDonde(this.def(), a.ambitos)),
        cuando: textoPeriodo(a),
        sustento: a.sustento,
        enCurso: estadoActivacion(a, this.hoy()) !== 'terminada',
        estado: ESTADOS[estadoActivacion(a, this.hoy())],
        fin: a.terminada ? `Terminó porque: ${a.terminada.motivo}.` : '',
      }))
      .sort((a, b) => Number(b.enCurso) - Number(a.enCurso));
  });

  constructor() {
    effect(() => {
      const s = this.actual();
      if (s) this.interfazService.fijar(s.nombre, [{ t: 'Situaciones', url: '/situaciones' }, { t: s.nombre }]);
      else void this.router.navigate(['/situaciones'], { replaceUrl: true });
    });
  }

  // Deja el ítem puesto en la regla y la abre para decir qué pasa.
  protected prever(codigo: string): void {
    const s = this.actual();
    if (!codigo || !s) return;
    try {
      this.reglasService.prever(s.nombre, codigo);
      this.interfazService.avisar(`Ahora di qué pasa con ${s.nombre} en esta regla.`);
      void this.router.navigate(['/reglas', codigo]);
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}

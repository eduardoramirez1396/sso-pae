import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { HistorialCambios } from '@features/bitacora/components/historial-cambios/historial-cambios';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { CampoFecha } from '@shared/ui/campo-fecha/campo-fecha';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { REGIONES } from '../../data/regiones.data';
import { DatosFeriado } from '../../models/feriado.model';
import { FeriadosService } from '../../services/feriados.service';
import { UsoFeriadosService } from '../../services/uso-feriados.service';
import { anioDe, diaSemana, fechasDe, finDeSemana } from '../../utils/feriado.util';

const VACIO: DatosFeriado = { nombre: '', desde: '', hasta: '', regiones: [], cadaAnio: false, norma: '' };

@Component({
  selector: 'app-feriado-formulario',
  imports: [CampoFecha, Encabezado, HistorialCambios, Icono, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './feriado-formulario.html',
})
export class FeriadoFormulario {
  private readonly feriadosService = inject(FeriadosService);
  private readonly sesionService = inject(SesionService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);
  protected readonly usoFeriadosService = inject(UsoFeriadosService);

  readonly id = input('');
  readonly anio = input<string>();

  protected readonly REGIONES: OpcionSelector[] = REGIONES.map((r) => ({ valor: r, etiqueta: r }));
  protected readonly actual = computed(() => this.feriadosService.feriado(this.id()));
  protected readonly edita = computed(() => this.sesionService.puede('REG/REG/MOD'));
  protected readonly d = linkedSignal<DatosFeriado>(() => this.actual() ?? VACIO);
  protected readonly porRegion = linkedSignal(() => !!this.actual()?.regiones.length);
  protected readonly tocado = signal<ReadonlySet<keyof DatosFeriado>>(new Set());
  protected readonly quitando = signal(false);

  protected readonly anioInicial = computed(() => Number(this.anio()) || null);
  protected readonly errorNombre = computed(() => this.feriadosService.errorNombre(this.d().nombre));
  protected readonly errorFechas = computed(() => this.feriadosService.errorFechas(this.d(), this.id()));
  protected readonly errorDonde = computed(() => (this.porRegion() && !this.d().regiones.length ? 'Elige al menos una región.' : ''));
  protected readonly error = computed(() => this.errorNombre() || this.errorDonde() || this.errorFechas());
  protected readonly cambio = computed(() => {
    const a = this.actual();
    if (!a || this.error()) return !a;
    const n = this.feriadosService.revisado(this.d(), this.id());
    return JSON.stringify(n) !== JSON.stringify(this.feriadosService.revisado(a, this.id()));
  });
  // Un feriado en sábado o domingo no cambia ninguna cuenta.
  protected readonly cuando = computed(() => {
    const { desde, hasta } = this.d();
    if (!desde || this.errorFechas()) return '';
    const l = fechasDe({ desde, hasta });
    const dias = l.length > 1 ? `${diaSemana(desde)} a ${diaSemana(hasta)}` : diaSemana(desde);
    const t = dias.charAt(0).toUpperCase() + dias.slice(1);
    return l.every(finDeSemana) ? `${t}: ese día no se trabaja igual.` : `${t}.`;
  });
  protected readonly soloAnio = computed(() => (this.d().desde ? `Solo ${anioDe(this.d().desde)}` : 'Solo ese año'));
  protected readonly enlace = computed(() => (/^https:\/\/\S+$/.test(this.d().norma.trim()) ? this.d().norma.trim() : ''));

  constructor() {
    effect(() => {
      const f = this.actual();
      if (this.id() && !f) return void this.router.navigate(['/feriados'], { replaceUrl: true });
      const t = f?.nombre ?? 'Agregar feriado';
      this.interfazService.fijar(t, [{ t: 'Catálogos' }, { t: 'Feriados', url: '/feriados' }, { t }]);
    });
  }

  protected poner(c: Partial<DatosFeriado>): void {
    this.d.update((d) => ({ ...d, ...c }));
    this.tocado.update((s) => new Set([...s, ...(Object.keys(c) as (keyof DatosFeriado)[])]));
  }

  protected donde(porRegion: boolean): void {
    this.porRegion.set(porRegion);
    if (!porRegion) this.poner({ regiones: [] });
  }

  protected guardar(): void {
    if (this.error() || !this.cambio()) return;
    this.hacer(this.actual() ? 'Se guardó.' : 'Se agregó. Las reglas ya no cuentan ese día.', () => {
      if (this.actual()) this.feriadosService.cambiar(this.id(), this.d());
      else this.feriadosService.crear(this.d());
    });
  }

  protected quitar(): void {
    this.hacer('Se quitó.', () => this.feriadosService.quitar(this.id()));
  }

  private hacer(listo: string, fn: () => void): void {
    const anio = anioDe(this.d().desde);
    try {
      fn();
      this.interfazService.avisar(listo);
      void this.router.navigate(['/feriados'], { queryParams: { anio }, replaceUrl: true });
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}

import { booleanAttribute, ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { LUGAR } from '@features/alcances/data/alcances.data';
import { AlcancesService } from '@features/alcances/services/alcances.service';
import { AMBITO_NACIONAL } from '@features/catalogos/data/ambito.data';
import { CatalogosService } from '@features/catalogos/services/catalogos.service';
import { ReglasService } from '@features/reglas/services/reglas.service';
import { CampoSustento } from '@features/normas/components/campo-sustento/campo-sustento';
import { CampoFecha } from '@shared/ui/campo-fecha/campo-fecha';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { MINIMO_MOTIVO } from '@shared/utils/motivo.util';
import { SituacionesService } from '../../services/situaciones.service';
import { conMayuscula, enCurso, textoDonde, textoPeriodo } from '../../utils/situacion.util';

// Activar o terminar una situación, con las reglas que cambian a la vista.
@Component({
  selector: 'app-situacion-activar',
  imports: [CampoFecha, CampoSustento, Encabezado, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './situacion-activar.html',
})
export class SituacionActivar {
  private readonly situacionesService = inject(SituacionesService);
  private readonly alcancesService = inject(AlcancesService);
  private readonly reglasService = inject(ReglasService);
  protected readonly catalogosService = inject(CatalogosService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();
  // Viene de la ruta: activar o terminar.
  readonly termina = input(false, { transform: booleanAttribute });
  // Viene en la dirección: la activación que se quiere terminar.
  readonly de = input<string>();

  protected readonly actual = computed(() => this.situacionesService.situacion(this.id()));
  protected readonly def = computed(() => this.alcancesService.de(this.actual()?.alcance ?? LUGAR));
  protected readonly esLugar = computed(() => this.def().id === LUGAR);
  protected readonly hoy = this.situacionesService.hoy;
  private readonly curso = computed(() => (this.actual() ? enCurso(this.actual()!, this.hoy()) : []));
  protected readonly activas = computed<OpcionSelector[]>(() =>
    this.curso().map((a) => ({ valor: a.id, etiqueta: a.ambitos.join(', '), detalle: textoPeriodo(a) })),
  );
  protected readonly conocidos = computed<OpcionSelector[]>(() =>
    this.situacionesService.conocidos(this.def().id).map((x) => ({ valor: x, etiqueta: x })),
  );
  protected readonly terminan = linkedSignal<string[]>(() => {
    const l = this.activas().map((a) => a.valor);
    return this.de() && l.includes(this.de()!) ? [this.de()!] : l.length === 1 ? l : [];
  });
  protected readonly ambitos = signal<string[]>([]);
  protected readonly desde = signal(this.situacionesService.hoy());
  protected readonly hasta = signal('');
  protected readonly sustento = signal('');
  protected readonly motivo = signal('');
  protected readonly reglas = computed(() =>
    this.reglasService.cambianCon(this.actual()?.nombre ?? '').map((r) => ({ codigo: r.codigo, nombre: this.reglasService.nombre(r) })),
  );
  protected readonly donde = computed(() => {
    const l = this.termina()
      ? this.curso()
          .filter((a) => this.terminan().includes(a.id))
          .flatMap((a) => a.ambitos)
      : this.ambitos();
    return l.length ? conMayuscula(textoDonde(this.def(), l)) : '';
  });
  private readonly datos = computed(() => ({
    ambitos: this.ambitos(),
    desde: this.desde(),
    hasta: this.hasta(),
    sustento: this.sustento(),
  }));
  protected readonly errorDonde = computed(() =>
    this.termina() || !this.actual() ? '' : this.situacionesService.errorAmbitos(this.actual()!, this.ambitos()),
  );
  protected readonly errorHasta = computed(() => (this.hasta() && this.hasta() < this.desde() ? 'Debe terminar después de empezar.' : ''));
  protected readonly listo = computed(() => {
    if (this.termina()) return this.terminan().length > 0 && this.motivo().trim().length >= MINIMO_MOTIVO;
    return !!this.actual() && !this.situacionesService.errorActivacion(this.actual()!, this.datos());
  });

  constructor() {
    effect(() => {
      const s = this.actual();
      if (!s) return void this.router.navigate(['/situaciones'], { replaceUrl: true });
      if (this.termina() && !this.curso().length) return void this.router.navigate(['/situaciones', s.id], { replaceUrl: true });
      const t = this.termina() ? 'Terminar' : 'Activar';
      this.interfazService.fijar(`${t} ${s.nombre}`, [
        { t: 'Situaciones', url: '/situaciones' },
        { t: s.nombre, url: `/situaciones/${s.id}` },
        { t },
      ]);
    });
  }

  // Todo el país ya incluye a las demás.
  protected elegirLugares(l: string[]): void {
    const nuevo = l.find((x) => !this.ambitos().includes(x));
    this.ambitos.set(nuevo === AMBITO_NACIONAL ? [AMBITO_NACIONAL] : l.filter((x) => x !== AMBITO_NACIONAL || l.length === 1));
  }

  protected confirmar(): void {
    const s = this.actual();
    if (!s || !this.listo()) return;
    try {
      if (this.termina()) this.situacionesService.terminar(s.id, this.terminan(), this.motivo());
      else this.situacionesService.activar(s.id, this.datos(), this.reglas().length);
      this.interfazService.avisar(this.termina() ? 'Terminó. Las reglas volvieron a lo normal.' : 'Se activó la situación.');
      void this.router.navigate(['/situaciones', s.id], { replaceUrl: true });
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
    }
  }
}

import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { MIGA_ADMIN } from '@core/navegacion/migas.data';
import { RefsService } from '@core/navegacion/refs.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { Encabezado } from '@shared/ui/encabezado/encabezado';
import { Icono } from '@shared/ui/icono/icono';
import { BorradorAplicativo } from '../../models/borradores-aplicativo.model';
import { cifras } from '../../utils/cifras.util';
import { PASOS } from './aplicativo-formulario.data';
import { AplicativoFormularioStore } from './aplicativo-formulario.store';
import { PasoDatos } from './paso-datos/paso-datos';
import { PasoEstructura } from './paso-estructura/paso-estructura';
import { PasoPerfiles } from './paso-perfiles/paso-perfiles';
import { VistaPreviaAplicativo } from './vista-previa-aplicativo/vista-previa-aplicativo';

@Component({
  selector: 'app-aplicativo-formulario',
  imports: [Encabezado, FormsModule, Icono, PasoDatos, PasoEstructura, PasoPerfiles, RouterLink, VistaPreviaAplicativo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './aplicativo-formulario.html',
  providers: [AplicativoFormularioStore],
})
export class AplicativoFormulario implements OnInit {
  private readonly borradoresService = inject(BorradoresService);
  private readonly refsService = inject(RefsService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly interfazService = inject(InterfazService);
  protected readonly formulario = inject(AplicativoFormularioStore);

  readonly ref = input<string>();
  readonly borrador = input<string>();

  protected readonly PASOS = PASOS;
  protected readonly volver = computed(() => (this.formulario.existente() ? `/admin/aplicativos/${this.ref()}` : '/admin/aplicativos'));

  ngOnInit(): void {
    this.formulario.id.set(this.refsService.resolver('cliente', this.ref()));
    const c = this.formulario.existente();
    if (this.ref() && !c) {
      this.refsService.rechazar(this.ref(), this.vigilanteService.actor());
      return;
    }
    if (c) {
      this.formulario.cargar(c);
      this.interfazService.fijar('Editar aplicativo', [
        MIGA_ADMIN,
        { t: 'Aplicativos', url: '/admin/aplicativos' },
        { t: c.nombre, url: `/admin/aplicativos/${this.ref()}` },
        { t: 'Editar' },
      ]);
      return;
    }
    this.interfazService.fijar('Nuevo aplicativo', [MIGA_ADMIN, { t: 'Aplicativos', url: '/admin/aplicativos' }, { t: 'Nuevo' }]);
    const b = this.borrador() ? this.borradoresService.leer<BorradorAplicativo>(this.borrador()!, 'cliente') : null;
    if (b) this.formulario.retomar(b);
  }

  protected resumenPaso(n: number): string {
    if (n === 1) return this.formulario.nombre() ? this.formulario.nombre() : 'Nombre, unidad y direcciones';
    if (n === 2) {
      const c = cifras(this.formulario.modulos());
      return c.modulos ? `${c.modulos} módulos · ${c.acciones} acciones` : 'Qué se puede hacer';
    }
    return this.formulario.perfiles().length ? `${this.formulario.perfiles().length} perfiles` : 'Quién hace qué';
  }

  protected irPaso(n: number): void {
    if (n < 1 || n > 3) return;
    this.formulario.paso.set(n);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private enfocarError(): void {
    setTimeout(
      () =>
        (document.querySelector('[aria-invalid="true"], .selector.invalido, .aviso-peligro') as HTMLElement | null)?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        }),
      30,
    );
  }

  protected siguiente(): void {
    const errores1 = Object.values(this.formulario.errorDatos()).some(Boolean);
    if (this.formulario.editando() || this.formulario.paso() === 1) {
      this.formulario.intentoDatos.set(true);
      if (errores1) return this.enfocarError();
      if (this.formulario.editando()) return this.formulario.guardar();
      return this.irPaso(2);
    }
    if (this.formulario.paso() === 2) {
      this.formulario.intentoEstructura.set(true);
      if (this.formulario.errorEstructura()) return this.enfocarError();
      this.formulario.proponerPerfiles();
      return this.irPaso(3);
    }
    this.formulario.intentoPerfiles.set(true);
    if (this.formulario.errorPerfiles()) return this.enfocarError();
    this.formulario.guardar();
  }
}

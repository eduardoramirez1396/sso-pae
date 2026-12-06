import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { VigilanteService } from '@features/sesiones/services/vigilante.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { EdicionTiposUsuarioService } from '../../services/edicion-tipos-usuario.service';
import { PoliticasService } from '../../services/politicas.service';

@Component({
  selector: 'app-tipos-usuario',
  imports: [Icono, RouterLink, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tipos-usuario.html',
  host: { class: 'block min-w-0' },
})
export class TiposUsuario {
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  private readonly edicionTiposUsuarioService = inject(EdicionTiposUsuarioService);
  private readonly politicasService = inject(PoliticasService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly vigilanteService = inject(VigilanteService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly puede = computed(() => this.vigilanteService.contexto().permisos.has('politicas.publicar'));
  protected readonly creando = signal(false);
  protected readonly nombre = signal('');
  protected readonly visto = signal(false);
  protected readonly parecido = signal('');
  protected readonly filas = computed(() => {
    const personas = this.consultaUsuariosService.identidades().filter((i) => i.estado !== 'baja');
    return this.tiposUsuarioService
      .tipos()
      .map((tipo) => ({
        tipo,
        politica: this.politicasService.politica(tipo.id),
        personas: personas.filter((i) => i.tipo === tipo.id).length,
      }))
      .sort((a, b) => Number(!!a.tipo.inactivo) - Number(!!b.tipo.inactivo));
  });
  protected readonly opciones = computed<OpcionSelector[]>(() =>
    this.tiposUsuarioService.activos().map((t) => ({ valor: t.id, etiqueta: t.nombre, grupo: t.externo ? 'Externos' : 'Internos' })),
  );
  protected readonly problema = computed(() => this.tiposUsuarioService.problemaNombre(this.nombre()));
  protected readonly error = computed(() =>
    this.nombre().trim() && (this.visto() || this.problema().startsWith('Ya existe')) ? this.problema() : '',
  );

  protected abrir(): void {
    this.nombre.set('');
    this.visto.set(false);
    this.parecido.set('');
    this.creando.set(true);
    setTimeout(() => this.elemento.nativeElement.querySelector<HTMLInputElement>('#tu-nombre')?.focus(), 60);
  }

  protected crear(): void {
    try {
      const tipo = this.edicionTiposUsuarioService.crear(this.nombre(), this.parecido(), this.vigilanteService.actor()!);
      this.interfazService.avisar(`Se creó ${tipo.nombre}. Aquí ajustas su política.`, 'ok');
      void this.router.navigate(['/admin/catalogos/usuario', tipo.id]);
    } catch (e) {
      this.visto.set(true);
      this.interfazService.avisar((e as Error).message, 'peligro');
    }
  }
}

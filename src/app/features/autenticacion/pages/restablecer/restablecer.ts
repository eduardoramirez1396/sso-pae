import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { Cargando } from '@shared/ui/cargando/cargando';
import { Icono } from '@shared/ui/icono/icono';
import { esperar } from '@shared/utils/esperar.util';
import { MarcoAuth } from '../../components/marco-auth/marco-auth';
import { ContrasenasService } from '../../services/contrasenas.service';

@Component({
  selector: 'app-restablecer',
  imports: [MarcoAuth, FormsModule, RouterLink, Icono, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './restablecer.html',
})
export class Restablecer implements OnInit {
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly contrasenasService = inject(ContrasenasService);

  readonly t = input<string>();

  protected readonly nueva = signal('');
  protected readonly repetir = signal('');
  protected readonly estado = signal<'revisando' | 'invalido' | 'form' | 'listo'>('revisando');
  protected readonly tipo = signal<'recuperar' | 'activar'>('recuperar');
  protected readonly nombre = signal('');
  protected readonly error = signal('');
  protected readonly mensaje = signal('');
  protected readonly cargando = signal(false);
  private readonly persona = computed(() => this.consultaUsuariosService.identidades().find((i) => i.nombre === this.nombre()));
  protected readonly reglas = computed(() => this.contrasenasService.reglasClave(this.nueva(), this.persona()));

  async ngOnInit(): Promise<void> {
    await esperar(500);
    const r = await this.contrasenasService.revisarEnlace(this.t() ?? '');
    if (!r.ok) {
      this.estado.set('invalido');
      return;
    }
    this.tipo.set(r.tipo!);
    this.nombre.set(r.persona?.nombre ?? '');
    this.estado.set('form');
  }

  protected async guardar(): Promise<void> {
    this.error.set('');
    if (this.nueva() !== this.repetir()) {
      this.error.set('Las contraseñas no coinciden.');
      return;
    }
    this.cargando.set(true);
    const r = await this.contrasenasService.restablecer(this.t() ?? '', this.nueva());
    this.cargando.set(false);
    if (!r.ok) this.error.set(r.mensaje);
    else {
      this.mensaje.set(r.mensaje);
      this.estado.set('listo');
    }
  }
}

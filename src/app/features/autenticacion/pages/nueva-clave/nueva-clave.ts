import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { pestana } from '@core/almacenamiento/almacenamiento.util';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { Cargando } from '@shared/ui/cargando/cargando';
import { Icono } from '@shared/ui/icono/icono';
import { esperar } from '@shared/utils/esperar.util';
import { MarcoAuth } from '../../components/marco-auth/marco-auth';
import { ContrasenasService } from '../../services/contrasenas.service';
import { SegundoFactorService } from '../../services/segundo-factor.service';

@Component({
  selector: 'app-nueva-clave',
  imports: [MarcoAuth, FormsModule, RouterLink, Icono, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './nueva-clave.html',
})
export class NuevaClave {
  private readonly segundoFactorService = inject(SegundoFactorService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly contrasenasService = inject(ContrasenasService);
  private readonly router = inject(Router);

  private readonly txId = pestana.leer<string | null>('tx', null);
  protected readonly nueva = signal('');
  protected readonly repetir = signal('');
  protected readonly error = signal('');
  protected readonly cargando = signal(false);
  protected readonly persona = computed(() => {
    const tx = this.segundoFactorService.tx(this.txId);
    return tx?.cambiarClave ? this.consultaUsuariosService.identidad(tx.sub) : undefined;
  });
  protected readonly reglas = computed(() => this.contrasenasService.reglasClave(this.nueva(), this.persona()));
  protected readonly lista = computed(() => this.reglas().every((r) => r.ok) && this.nueva() === this.repetir());

  protected async guardar(): Promise<void> {
    this.error.set('');
    if (this.nueva() !== this.repetir()) return this.error.set('Las contraseñas no coinciden.');
    this.cargando.set(true);
    await esperar(350);
    const r = await this.contrasenasService.cambiarClaveInicial(this.txId ?? '', this.nueva());
    this.cargando.set(false);
    if (r.ok) {
      await this.router.navigateByUrl(r.destino);
      return;
    }
    this.error.set(r.mensaje);
    if (r.reiniciar) setTimeout(() => void this.router.navigate(['/sso/ingreso'], { queryParams: { motivo: r.mensaje } }), 2200);
  }
}

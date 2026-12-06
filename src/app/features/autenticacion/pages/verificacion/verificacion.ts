import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { pestana } from '@core/almacenamiento/almacenamiento.util';
import { PARAMETROS } from '@core/config/sistema.config';
import { PASO_TOTP, pasoTotp } from '@core/cripto/totp.util';
import { AutenticadorService } from '@core/externos/autenticador.service';
import { BuzonService } from '@core/externos/buzon.service';
import { duracion } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { DemoService } from '@features/demo/services/demo.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { Cargando } from '@shared/ui/cargando/cargando';
import { Icono } from '@shared/ui/icono/icono';
import { enmascararCorreo } from '@shared/utils/enmascarar.util';
import { esperar } from '@shared/utils/esperar.util';
import { MarcoAuth } from '../../components/marco-auth/marco-auth';
import { SegundoFactorService } from '../../services/segundo-factor.service';

@Component({
  selector: 'app-verificacion',
  imports: [MarcoAuth, FormsModule, RouterLink, Icono, Cargando],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './verificacion.html',
})
export class Verificacion {
  private readonly segundoFactorService = inject(SegundoFactorService);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly buzonService = inject(BuzonService);
  private readonly autenticadorService = inject(AutenticadorService);
  private readonly demoService = inject(DemoService);
  private readonly relojService = inject(RelojService);
  private readonly router = inject(Router);

  private readonly txId = pestana.leer<string | null>('tx', null);
  protected readonly codigo = signal('');
  protected readonly error = signal('');
  protected readonly info = signal('');
  protected readonly cargando = signal(false);
  protected readonly codigoApp = signal('');
  protected readonly tx = computed(() => {
    const t = this.segundoFactorService.tx(this.txId);
    return t && t.vence > this.relojService.ahoraSig() ? t : undefined;
  });
  protected readonly persona = computed(() => (this.tx() ? this.consultaUsuariosService.identidad(this.tx()!.sub) : undefined));
  protected readonly correoMasc = computed(() => enmascararCorreo(this.persona()?.correo ?? ''));
  protected readonly ultimoCorreo = computed(() => this.buzonService.de(this.persona()?.correo ?? '').find((c) => c.codigo));
  protected readonly mailpit = this.buzonService.mailpit;
  protected readonly vigencia = computed(() => Math.max(0, (this.tx()?.codigoVence ?? 0) - this.relojService.ahoraSig()));
  protected readonly espera = computed(() => {
    const u = this.tx()?.ultimoEnvio;
    return u ? Math.max(0, Math.ceil((PARAMETROS.esperaReenvioSeg * 1000 - (this.relojService.ahoraSig() - u)) / 1000)) : 0;
  });
  protected readonly reenvios = computed(() => Math.max(0, PARAMETROS.reenviosMax + 1 - (this.tx()?.envios ?? 0)));
  protected readonly restoTotp = computed(() => PASO_TOTP - (Math.floor(this.relojService.ahoraSig() / 1000) % PASO_TOTP));
  protected readonly dur = duracion;

  constructor() {
    let paso = -1;
    setInterval(async () => {
      const t = this.tx();
      const p = this.persona();
      if (!t || !p || t.metodo !== 'app') return;
      const actual = pasoTotp(this.relojService.ahora());
      const cuenta = this.autenticadorService.de(p.usuario);
      if (!cuenta || (t.enrolar && cuenta.secreto !== t.enrolar)) {
        this.codigoApp.set('');
        return;
      }
      if (actual !== paso || !this.codigoApp()) {
        paso = actual;
        this.codigoApp.set(await this.demoService.codigoApp(p.usuario, t.enrolar));
      }
    }, 500);
  }

  protected cambiar(m: 'correo' | 'app'): void {
    this.error.set('');
    this.codigo.set('');
    this.segundoFactorService.cambiarMetodo(this.txId!, m);
    if (m === 'correo' && !this.tx()?.codigoHash) void this.reenviar();
  }

  protected enrolar(): void {
    const t = this.tx();
    const p = this.persona();
    if (t?.enrolar && p) {
      this.autenticadorService.agregar({ etiqueta: `SGI-PAE (${p.usuario})`, usuario: p.usuario, secreto: t.enrolar });
      this.info.set('Cuenta agregada a la app. Escribe el código que muestra.');
    }
  }

  protected async reenviar(): Promise<void> {
    this.error.set('');
    const r = await this.segundoFactorService.enviarCodigo(this.txId!);
    if (r.ok) this.info.set(r.mensaje);
    else this.error.set(r.mensaje);
  }

  protected async verificar(): Promise<void> {
    this.error.set('');
    this.info.set('');
    this.cargando.set(true);
    await esperar(400);
    const r = await this.segundoFactorService.verificarFactor(this.txId!, this.codigo());
    this.cargando.set(false);
    this.codigo.set('');
    if (r.ok) {
      await this.router.navigateByUrl(r.destino);
      return;
    }
    this.error.set(r.mensaje);
    if (r.reiniciar) setTimeout(() => void this.router.navigate(['/sso/ingreso'], { queryParams: { motivo: r.mensaje } }), 2200);
  }
}

import { inject, Injectable } from '@angular/core';
import { pasoTotp, totp } from '@core/cripto/totp.util';
import { AutenticadorService } from '@core/externos/autenticador.service';
import { RelojService } from '@core/tiempo/reloj.service';
import { IngresoService } from '@features/autenticacion/services/ingreso.service';
import { SegundoFactorService } from '@features/autenticacion/services/segundo-factor.service';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { esperar } from '@shared/utils/esperar.util';
import { CLAVE_DEMO } from '../data/demo.data';

@Injectable({ providedIn: 'root' })
export class DemoService {
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly ingresoService = inject(IngresoService);
  private readonly segundoFactorService = inject(SegundoFactorService);
  private readonly autenticadorService = inject(AutenticadorService);
  private readonly relojService = inject(RelojService);

  async codigoApp(usuario: string, secretoEnrolar?: string): Promise<string> {
    const id = this.consultaUsuariosService.porUsuario(usuario);
    const secreto = secretoEnrolar ?? this.autenticadorService.de(usuario)?.secreto ?? '';
    const paso = Math.max(pasoTotp(this.relojService.ahora()), (id?.totpUltimoPaso ?? -1) + 1);
    return totp(secreto, paso * 30_000);
  }

  async entrarRapido(
    usuario: string,
    continuar: string | undefined,
    progreso: (t: string) => void,
  ): Promise<{ ok: true; destino: string } | { ok: false; mensaje: string }> {
    progreso('Comprobando usuario y contraseña…');
    await esperar(450);
    const r = await this.ingresoService.ingresar(usuario, CLAVE_DEMO, continuar);
    if (r.tipo === 'error' || r.tipo === 'no_disponible') return { ok: false, mensaje: r.mensaje };
    if (r.tipo === 'listo') {
      progreso('Abriendo tu sesión…');
      await esperar(350);
      return { ok: true, destino: r.destino };
    }
    const tx = this.segundoFactorService.tx(r.txId)!;
    progreso(tx.metodo === 'correo' ? 'Enviando el código a tu correo…' : 'Tu política pide la app autenticadora…');
    await esperar(350);
    return { ok: true, destino: '/sso/verificacion' };
  }
}

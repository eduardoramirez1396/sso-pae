import { inject, Injectable } from '@angular/core';
import { Idp } from './idp';
import { Autenticador, Buzon } from './externos';
import { Reloj } from './reloj';
import { pasoTotp, totp } from './cripto';
import { CLAVE_DEMO } from './semilla';

const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Atajos de la demostración: hacen el flujo real, como lo haría la persona. */
@Injectable({ providedIn: 'root' })
export class Demo {
  private readonly idp = inject(Idp);
  private readonly buzon = inject(Buzon);
  private readonly autenticador = inject(Autenticador);
  private readonly reloj = inject(Reloj);

  /** Código que mostraría la app autenticadora del teléfono (sin repetir uno ya usado). */
  async codigoApp(usuario: string, secretoEnrolar?: string): Promise<string> {
    const id = this.idp.porUsuario(usuario);
    const secreto = secretoEnrolar ?? this.autenticador.de(usuario)?.secreto ?? '';
    const paso = Math.max(pasoTotp(this.reloj.ahora()), (id?.totpUltimoPaso ?? -1) + 1);
    return totp(secreto, paso * 30_000);
  }

  async entrarRapido(usuario: string, continuar: string | undefined, progreso: (t: string) => void): Promise<{ ok: true; destino: string } | { ok: false; mensaje: string }> {
    progreso('Comprobando usuario y contraseña…');
    await esperar(450);
    const r = await this.idp.ingresar(usuario, CLAVE_DEMO, continuar);
    if (r.tipo === 'error' || r.tipo === 'no_disponible') return { ok: false, mensaje: r.mensaje };
    if (r.tipo === 'listo') {
      progreso('Abriendo tu sesión…');
      await esperar(350);
      return { ok: true, destino: r.destino };
    }
    // El segundo factor no se salta: la persona escribe el código (le llega al correo o a su app).
    const tx = this.idp.tx(r.txId)!;
    progreso(tx.metodo === 'correo' ? 'Enviando el código a tu correo…' : 'Tu política pide la app autenticadora…');
    await esperar(350);
    return { ok: true, destino: '/sso/verificacion' };
  }

  /** Completa también el segundo factor (solo para pruebas automáticas). */
  async entrarCompleto(usuario: string, continuar: string | undefined, progreso: (t: string) => void): Promise<{ ok: true; destino: string } | { ok: false; mensaje: string }> {
    const r = await this.idp.ingresar(usuario, CLAVE_DEMO, continuar);
    if (r.tipo === 'error' || r.tipo === 'no_disponible') return { ok: false, mensaje: r.mensaje };
    if (r.tipo === 'listo') return { ok: true, destino: r.destino };
    const tx = this.idp.tx(r.txId)!;
    let codigo = '';
    if (tx.metodo === 'correo') {
      progreso('Leyendo el código en el buzón simulado…');
      await esperar(600);
      codigo = this.buzon.ultimoCodigo(this.idp.identidad(tx.sub)!.correo) ?? '';
    } else {
      progreso('Leyendo la aplicación autenticadora…');
      await esperar(600);
      if (tx.enrolar) this.autenticador.agregar({ etiqueta: `SGI-PAE (${usuario})`, usuario, secreto: tx.enrolar });
      codigo = await this.codigoApp(usuario, tx.enrolar);
    }
    progreso('Verificando el segundo factor…');
    await esperar(350);
    const v = await this.idp.verificarFactor(r.txId, codigo);
    if (!v.ok) return { ok: false, mensaje: v.mensaje };
    progreso('Abriendo tu sesión…');
    await esperar(300);
    return { ok: true, destino: v.destino };
  }
}

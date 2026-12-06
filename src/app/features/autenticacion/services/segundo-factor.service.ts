import { inject, Injectable } from '@angular/core';
import { pestana } from '@core/almacenamiento/almacenamiento.util';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL, PARAMETROS, RUTA_SISTEMAS } from '@core/config/sistema.config';
import { codigoNumerico } from '@core/cripto/aleatorio.util';
import { hex } from '@core/cripto/codificacion.util';
import { sha256 } from '@core/cripto/hash.util';
import { pasoTotp, secretoTotp, totp } from '@core/cripto/totp.util';
import { IdpStore } from '@core/estado/idp.store';
import { BuzonService } from '@core/externos/buzon.service';
import { MIN } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { MetodoFactor } from '@features/politicas/models/politica.model';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { enmascararCorreo } from '@shared/utils/enmascarar.util';
import { TxIngreso } from '../models/tx-ingreso.model';
import { AperturaSesionService } from './apertura-sesion.service';
import { IntentosFallidosService } from './intentos-fallidos.service';

@Injectable({ providedIn: 'root' })
export class SegundoFactorService {
  private readonly idpStore = inject(IdpStore);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly relojService = inject(RelojService);
  private readonly buzonService = inject(BuzonService);
  private readonly intentosFallidosService = inject(IntentosFallidosService);
  private readonly aperturaSesionService = inject(AperturaSesionService);

  tx(id: string | null): TxIngreso | undefined {
    if (!id) return undefined;
    return this.idpStore.valor().txs.find((t) => t.id === id);
  }

  async enviarCodigo(txId: string): Promise<{ ok: boolean; mensaje: string }> {
    const tx = this.tx(txId);
    const ahora = this.relojService.ahora();
    if (!tx || ahora > tx.vence) return { ok: false, mensaje: 'Tu ingreso venció. Vuelve a empezar.' };
    const id = this.consultaUsuariosService.identidad(tx.sub)!;
    if (tx.envios >= PARAMETROS.reenviosMax + 1)
      return { ok: false, mensaje: `Llegaste al límite de ${PARAMETROS.reenviosMax} reenvíos. Vuelve a empezar el ingreso.` };
    if (tx.ultimoEnvio && ahora - tx.ultimoEnvio < PARAMETROS.esperaReenvioSeg * 1000) {
      const s = Math.ceil((PARAMETROS.esperaReenvioSeg * 1000 - (ahora - tx.ultimoEnvio)) / 1000);
      return { ok: false, mensaje: `Espera ${s} s para pedir otro código.` };
    }
    const codigo = codigoNumerico(6);
    const hash = hex(await sha256(`${tx.id}:${codigo}`));
    this.idpStore.mutar((e) => {
      const t = e.txs.find((x) => x.id === txId)!;
      t.codigoHash = hash;
      t.codigoVence = ahora + PARAMETROS.codigoVigenciaMin * MIN;
      t.envios += 1;
      t.ultimoEnvio = ahora;
      t.metodo = 'correo';
    });
    this.buzonService.enviar({
      para: id.correo,
      asunto: 'Tu código de ingreso al SGI-PAE',
      cuerpo: `Hola, ${id.nombre}.\n\nTu código para ingresar es ${codigo}. Vence en ${PARAMETROS.codigoVigenciaMin} minutos y sirve una sola vez.\n\nSi no intentaste ingresar, no compartas este código y avisa al oficial de seguridad.`,
      codigo,
    });
    const envio = tx.envios + 1;
    this.bitacoraService.registrar({
      tipo: 'codigo_enviado',
      actor: 'Sistema',
      sujeto: id.nombre,
      sujetoSub: id.sub,
      unidad: id.unidad,
      ip: IP_LOCAL,
      detalle: `Código de un solo uso enviado a ${enmascararCorreo(id.correo)} (envío ${envio} de ${PARAMETROS.reenviosMax + 1}). El código no se registra.`,
      resultado: 'ok',
    });
    return { ok: true, mensaje: `Te enviamos un código a ${enmascararCorreo(id.correo)}.` };
  }

  cambiarMetodo(txId: string, metodo: MetodoFactor): void {
    const tx = this.tx(txId);
    if (!tx || !tx.metodos.includes(metodo)) return;
    const id = this.consultaUsuariosService.identidad(tx.sub)!;
    this.idpStore.mutar((e) => {
      const t = e.txs.find((x) => x.id === txId)!;
      t.metodo = metodo;
      t.enrolar = metodo === 'app' && !id.totp ? (t.enrolar ?? secretoTotp()) : undefined;
    });
  }

  async verificarFactor(
    txId: string,
    entrada: string,
  ): Promise<{ ok: true; destino: string } | { ok: false; mensaje: string; bloqueada?: boolean; reiniciar?: boolean }> {
    const tx = this.tx(txId);
    const ahora = this.relojService.ahora();
    if (!tx || ahora > tx.vence) return { ok: false, mensaje: 'Tu ingreso venció. Vuelve a empezar.', reiniciar: true };
    const id = this.consultaUsuariosService.identidad(tx.sub)!;
    if (id.bloqueada)
      return {
        ok: false,
        mensaje: 'Tu cuenta está bloqueada. Pide el desbloqueo al oficial de seguridad.',
        bloqueada: true,
        reiniciar: true,
      };
    const codigo = entrada.replace(/\D/g, '');
    let valido = false;
    if (tx.metodo === 'correo') {
      if (!tx.codigoHash) return { ok: false, mensaje: 'Pide un código nuevo para continuar.' };
      if (ahora > (tx.codigoVence ?? 0)) return { ok: false, mensaje: 'El código venció. Pide uno nuevo.' };
      valido = hex(await sha256(`${tx.id}:${codigo}`)) === tx.codigoHash;
      if (valido) this.idpStore.mutar((e) => (e.txs.find((x) => x.id === txId)!.codigoHash = undefined));
    } else {
      const secreto = tx.enrolar ?? id.totp;
      if (!secreto) return { ok: false, mensaje: 'No tienes una aplicación autenticadora registrada.' };
      const paso = pasoTotp(ahora);
      const ultimo = id.totpUltimoPaso ?? -1;
      for (const p of [paso - 1, paso, paso + 1]) {
        if (p > ultimo && (await totp(secreto, p * 30_000)) === codigo) {
          valido = true;
          this.idpStore.mutar((e) => (e.identidades.find((i) => i.sub === id.sub)!.totpUltimoPaso = p));
          break;
        }
      }
    }
    if (!valido) {
      const r = this.intentosFallidosService.registrarFallo(
        id,
        tx.metodo === 'correo' ? 'Código del correo incorrecto' : 'Código de la aplicación incorrecto',
      );
      if (r.bloqueada) {
        this.idpStore.mutar((e) => (e.txs = e.txs.filter((t) => t.id !== txId)));
        return {
          ok: false,
          mensaje: 'Tu cuenta se bloqueó por seguridad. Pide el desbloqueo al oficial de seguridad.',
          bloqueada: true,
          reiniciar: true,
        };
      }
      return {
        ok: false,
        mensaje: `El código no es correcto. Te quedan ${r.restantes} ${r.restantes === 1 ? 'intento' : 'intentos'} antes de que la cuenta se bloquee.`,
      };
    }
    this.idpStore.mutar((e) => {
      const x = e.identidades.find((i) => i.sub === id.sub)!;
      if (tx.enrolar) {
        x.totp = tx.enrolar;
        x.factor = 'app';
      } else if (x.factor === null) x.factor = tx.metodo;
      e.txs = e.txs.filter((t) => t.id !== txId);
    });
    pestana.borrar('tx');
    const r = this.aperturaSesionService.completar(this.consultaUsuariosService.identidad(id.sub)!, ['pwd', 'otp'], tx.via, tx.continuar);
    return { ok: true, destino: r.tipo === 'listo' ? r.destino : RUTA_SISTEMAS };
  }
}

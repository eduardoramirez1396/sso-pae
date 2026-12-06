import { inject, Injectable } from '@angular/core';
import { pestana } from '@core/almacenamiento/almacenamiento.util';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL, PARAMETROS } from '@core/config/sistema.config';
import { uuid } from '@core/cripto/aleatorio.util';
import { HASH_RELLENO, verificarClave } from '@core/cripto/hash.util';
import { secretoTotp } from '@core/cripto/totp.util';
import { IdpStore } from '@core/estado/idp.store';
import { MIN } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { CLAVE_DEMO } from '@features/demo/data/demo.data';
import { MetodoFactor, MetodoIngreso } from '@features/politicas/models/politica.model';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { exigeFactor } from '@features/politicas/utils/politica.util';
import { dispositivoActual } from '@features/sesiones/utils/sesion.util';
import { ConsultaUsuariosService } from '@features/usuarios/services/consulta-usuarios.service';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { enmascarar } from '@shared/utils/enmascarar.util';
import { MENSAJE_GENERICO } from '../data/autenticacion.data';
import { ResIngreso } from '../models/ingreso.model';
import { TxIngreso } from '../models/tx-ingreso.model';
import { destinoSeguro } from '../utils/destino-seguro.util';
import { AperturaSesionService } from './apertura-sesion.service';
import { IntentosFallidosService } from './intentos-fallidos.service';
import { SegundoFactorService } from './segundo-factor.service';

@Injectable({ providedIn: 'root' })
export class IngresoService {
  private readonly idpStore = inject(IdpStore);
  private readonly consultaUsuariosService = inject(ConsultaUsuariosService);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly politicasService = inject(PoliticasService);
  private readonly relojService = inject(RelojService);
  private readonly intentosFallidosService = inject(IntentosFallidosService);
  private readonly aperturaSesionService = inject(AperturaSesionService);
  private readonly segundoFactorService = inject(SegundoFactorService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);

  directorioCaido(): boolean {
    return this.idpStore.valor().directorioCaido;
  }

  fijarDirectorioCaido(v: boolean): void {
    this.idpStore.mutar((e) => (e.directorioCaido = v));
  }

  async ingresar(identificador: string, clave: string, continuar?: string): Promise<ResIngreso> {
    const id = this.consultaUsuariosService.porUsuario(identificador);
    const disp = dispositivoActual().nombre;
    if (!id) {
      await verificarClave(clave, HASH_RELLENO);
      this.bitacoraService.registrar({
        tipo: 'intento_fallido',
        actor: '(sin sesión)',
        ip: IP_LOCAL,
        dispositivo: disp,
        detalle: `Identificador no reconocido (${enmascarar(identificador.trim())}).`,
        resultado: 'fallido',
      });
      return { tipo: 'error', mensaje: MENSAJE_GENERICO };
    }
    const pol = this.politicasService.politica(id.tipo);
    const via: MetodoIngreso =
      pol.metodoIngreso === 'directorio' && !this.tiposUsuarioService.esExterno(id.tipo) && id.idDirectorio ? 'directorio' : 'cuenta_pae';
    if (via === 'directorio' && this.idpStore.valor().directorioCaido) {
      this.bitacoraService.registrar({
        tipo: 'intento_fallido',
        actor: id.nombre,
        actorSub: id.sub,
        sujeto: id.nombre,
        sujetoSub: id.sub,
        unidad: id.unidad,
        ip: IP_LOCAL,
        dispositivo: disp,
        detalle: 'El directorio institucional no respondió. No se ofrece otra forma de ingresar.',
        resultado: 'fallido',
      });
      return {
        tipo: 'no_disponible',
        mensaje: 'El ingreso con cuenta de red no está disponible en este momento. Inténtalo más tarde o avisa a la mesa de ayuda.',
      };
    }
    const correcta =
      via === 'directorio'
        ? (await verificarClave(clave, HASH_RELLENO), clave === CLAVE_DEMO)
        : id.claveHash
          ? await verificarClave(clave, id.claveHash)
          : (await verificarClave(clave, HASH_RELLENO), false);
    const base = {
      actor: id.nombre,
      actorSub: id.sub,
      sujeto: id.nombre,
      sujetoSub: id.sub,
      unidad: id.unidad,
      ip: IP_LOCAL,
      dispositivo: disp,
    };
    if (id.bloqueada) {
      this.bitacoraService.registrar({
        ...base,
        tipo: 'intento_fallido',
        detalle: 'Intento sobre una cuenta bloqueada: no se emite credencial.',
        resultado: 'fallido',
      });
      return { tipo: 'error', mensaje: MENSAJE_GENERICO };
    }
    if (id.estado !== 'activa') {
      this.bitacoraService.registrar({
        ...base,
        tipo: 'intento_fallido',
        detalle: `Intento sobre una cuenta ${id.estado === 'baja' ? 'dada de baja' : id.estado === 'pendiente' ? 'por aprobar' : 'suspendida'}.`,
        resultado: 'fallido',
      });
      return { tipo: 'error', mensaje: MENSAJE_GENERICO };
    }
    if (!correcta) {
      this.intentosFallidosService.registrarFallo(id, via === 'directorio' ? 'Contraseña de red incorrecta' : 'Contraseña incorrecta');
      return { tipo: 'error', mensaje: MENSAJE_GENERICO };
    }
    if (id.debeCambiarClave && (id.claveTemporalVence ?? 0) <= this.relojService.ahora()) {
      this.bitacoraService.registrar({
        ...base,
        tipo: 'intento_fallido',
        detalle: 'Usó su contraseña temporal después de que venció.',
        resultado: 'fallido',
      });
      return { tipo: 'error', mensaje: 'Tu contraseña temporal venció. Pide al administrador que la renueve.' };
    }
    const requiere = exigeFactor(pol) || id.factor !== null;
    if (!requiere) return this.aperturaSesionService.completar(id, ['pwd'], via, continuar);
    let metodos: MetodoFactor[] = id.exigeAutenticador ? ['app'] : pol.metodos.length ? [...pol.metodos] : ['correo'];
    if (id.exigeAutenticador === false && !metodos.length) metodos = ['correo'];
    let metodo: MetodoFactor = id.factor && metodos.includes(id.factor) ? id.factor : metodos[0];
    if (metodo === 'app' && !id.totp && metodos.includes('correo') && !id.exigeAutenticador) metodo = 'correo';
    const ahora = this.relojService.ahora();
    const tx: TxIngreso = {
      id: uuid(),
      sub: id.sub,
      creado: ahora,
      vence: ahora + PARAMETROS.txMin * MIN,
      requiereFactor: true,
      metodos,
      metodo,
      envios: 0,
      via,
      continuar: destinoSeguro(continuar),
      enrolar: metodo === 'app' && !id.totp ? secretoTotp() : undefined,
    };
    this.idpStore.mutar((e) => {
      e.txs = e.txs.filter((t) => t.sub !== id.sub && t.vence > ahora);
      e.txs.push(tx);
    });
    pestana.guardar('tx', tx.id);
    if (metodo === 'correo') await this.segundoFactorService.enviarCodigo(tx.id);
    return { tipo: 'factor', txId: tx.id };
  }
}

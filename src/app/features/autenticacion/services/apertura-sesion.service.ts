import { inject, Injectable } from '@angular/core';
import { pestana } from '@core/almacenamiento/almacenamiento.util';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL, PARAMETROS, RUTA_SISTEMAS } from '@core/config/sistema.config';
import { uuid } from '@core/cripto/aleatorio.util';
import { CookieSsoStore } from '@core/estado/cookie-sso.store';
import { IdpStore } from '@core/estado/idp.store';
import { NotificacionesService } from '@core/externos/notificaciones.service';
import { MIN } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import { MetodoIngreso } from '@features/politicas/models/politica.model';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { Sesion } from '@features/sesiones/models/sesion.model';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { describirAmr, dispositivoActual } from '@features/sesiones/utils/sesion.util';
import { Identidad } from '@features/usuarios/models/identidad.model';
import { RUTA_NUEVA_CLAVE } from '../data/autenticacion.data';
import { ResIngreso } from '../models/ingreso.model';
import { TxIngreso } from '../models/tx-ingreso.model';
import { destinoSeguro } from '../utils/destino-seguro.util';

@Injectable({ providedIn: 'root' })
export class AperturaSesionService {
  private readonly idpStore = inject(IdpStore);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly politicasService = inject(PoliticasService);
  private readonly relojService = inject(RelojService);
  private readonly sesionesService = inject(SesionesService);
  private readonly notificacionesService = inject(NotificacionesService);
  private readonly cookieSsoStore = inject(CookieSsoStore);

  completar(id: Identidad, amr: string[], via: MetodoIngreso, continuar?: string): ResIngreso {
    if (id.debeCambiarClave) {
      const ahora = this.relojService.ahora();
      const tx: TxIngreso = {
        id: uuid(),
        sub: id.sub,
        creado: ahora,
        vence: ahora + PARAMETROS.txMin * MIN,
        requiereFactor: false,
        metodos: [],
        metodo: null,
        envios: 0,
        via,
        continuar: destinoSeguro(continuar),
        cambiarClave: true,
        amr,
      };
      this.idpStore.mutar((e) => {
        e.txs = e.txs.filter((t) => t.sub !== id.sub && t.vence > ahora);
        e.txs.push(tx);
      });
      pestana.guardar('tx', tx.id);
      return { tipo: 'listo', destino: RUTA_NUEVA_CLAVE };
    }
    this.crearSesion(id, amr, via);
    const destino = destinoSeguro(continuar) ?? RUTA_SISTEMAS;
    if (destino.startsWith('/sso/authorize')) pestana.guardar('recien-ingreso', true);
    return { tipo: 'listo', destino };
  }

  private crearSesion(id: Identidad, amr: string[], via: MetodoIngreso): Sesion {
    const pol = this.politicasService.politica(id.tipo);
    const ahora = this.relojService.ahora();
    const previa = this.sesionesService.sesionActual();
    if (previa)
      this.sesionesService.finalizarSesion(previa.sid, 'cerrada', 'Se abrió otra sesión en este navegador', { nombre: 'Sistema', sub: '' });
    if (pol.sesionUnica) {
      for (const otra of this.idpStore.valor().sesiones.filter((s) => s.sub === id.sub && s.estado === 'activa')) {
        this.sesionesService.finalizarSesion(otra.sid, 'anulada', 'Ingreso desde otro dispositivo: una sola sesión a la vez', {
          nombre: 'Sistema',
          sub: '',
        });
        this.notificacionesService.avisar(
          id.sub,
          'Cerramos tu otra sesión',
          `Tu sesión en ${otra.dispositivo} se cerró porque ingresaste desde otro dispositivo. Si no fuiste tú, cambia tu contraseña.`,
          'aviso',
          '/cuenta',
        );
      }
    }
    const disp = dispositivoActual();
    const s: Sesion = {
      sid: uuid(),
      sub: id.sub,
      inicio: ahora,
      ultimaActividad: ahora,
      venceMax: ahora + pol.sesionMin * MIN,
      inactividadMin: pol.inactividadMin,
      amr,
      dispositivo: disp.nombre,
      tipoDispositivo: disp.tipo,
      ip: IP_LOCAL,
      navegador: this.sesionesService.navegador,
      estado: 'activa',
      clientes: [],
    };
    this.idpStore.mutar((e) => {
      e.sesiones.push(s);
      const x = e.identidades.find((i) => i.sub === id.sub)!;
      x.fallidos = 0;
      x.ultimoIngreso = ahora;
    });
    this.cookieSsoStore.fijar(s.sid);
    this.bitacoraService.registrar({
      tipo: 'ingreso',
      actor: id.nombre,
      actorSub: id.sub,
      sujeto: id.nombre,
      sujetoSub: id.sub,
      unidad: id.unidad,
      ip: IP_LOCAL,
      dispositivo: disp.nombre,
      detalle: `Ingreso con ${describirAmr(amr, via)}. Sesión de ${pol.sesionMin / 60} h; se cierra tras ${pol.inactividadMin} min sin actividad.`,
      resultado: 'ok',
    });
    return s;
  }
}

import { inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { huellaSecreto } from '@core/cripto/hash.util';
import { BovedaStore } from '@core/estado/boveda.store';
import { APP_CONSOLA } from '@features/aplicativos/data/conexion.data';
import { CuentaServicio } from '@features/aplicativos/models/cuenta-servicio.model';
import { ConsultaConexionesService } from '@features/aplicativos/services/consulta-conexiones.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { esperar } from '@shared/utils/esperar.util';
import { reniecDemo } from '../data/reniec.semilla';
import { RespuestaReniec } from '../models/reniec.model';

@Injectable({ providedIn: 'root' })
export class ReniecService {
  private readonly consultaConexionesService = inject(ConsultaConexionesService);
  private readonly permisosService = inject(PermisosService);
  private readonly bovedaStore = inject(BovedaStore);
  private readonly bitacoraService = inject(BitacoraService);

  conexion(): CuentaServicio | undefined {
    const l = this.consultaConexionesService
      .conexiones()
      .filter((c) => c.aplicativo === APP_CONSOLA.clientId && (c.consulta === 'personas' || /reniec/i.test(c.destino ?? '')));
    return l.find((c) => c.estado === 'activa') ?? l[0];
  }

  async consultar(dni: string, actor: Actor): Promise<RespuestaReniec> {
    if (!this.permisosService.puede(actor.sub, 'identidades.crear')) {
      this.permisosService.denegar(actor, 'consultar los datos de una persona');
      throw new Error('No puedes consultar los datos de una persona.');
    }
    const c = this.conexion();
    const e = c && this.consultaConexionesService.estado(c);
    if (!c || !e || e.id === 'desactivada') return { ok: false, motivo: 'sin_conexion' };
    await esperar(700);
    const secreto = this.bovedaStore.valor()[c.id];
    const responde = e.id !== 'falla' && !!secreto && (await huellaSecreto(secreto)) === c.huella;
    const datos = responde ? reniecDemo(dni) : null;
    this.bitacoraService.registrar({
      tipo: 'cuenta_servicio',
      actor: actor.nombre,
      actorSub: actor.sub,
      sujeto: `${c.id} · ${c.nombre}`,
      aplicativo: c.aplicativo,
      detalle: `Consultó el DNI ${dni.slice(0, 2)}••••${dni.slice(-2)} para registrar un usuario: ${!responde ? 'no respondió' : datos ? 'trajo los datos' : 'no figura'}.`,
      resultado: responde ? 'ok' : 'fallido',
    });
    return datos ? { ok: true, datos } : { ok: false, motivo: responde ? 'no_figura' : 'falla' };
  }
}

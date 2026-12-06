import { inject, Injectable } from '@angular/core';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IP_LOCAL } from '@core/config/sistema.config';
import { IdpStore } from '@core/estado/idp.store';
import { BuzonService } from '@core/externos/buzon.service';
import { RelojService } from '@core/tiempo/reloj.service';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { dispositivoActual } from '@features/sesiones/utils/sesion.util';
import { Identidad } from '@features/usuarios/models/identidad.model';

@Injectable({ providedIn: 'root' })
export class IntentosFallidosService {
  private readonly idpStore = inject(IdpStore);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly politicasService = inject(PoliticasService);
  private readonly relojService = inject(RelojService);
  private readonly buzonService = inject(BuzonService);

  registrarFallo(id: Identidad, motivo: string): { bloqueada: boolean; restantes: number } {
    const pol = this.politicasService.politica(id.tipo);
    const n = id.fallidos + 1;
    const bloquear = n >= pol.intentos;
    const disp = dispositivoActual().nombre;
    this.idpStore.mutar((e) => {
      const x = e.identidades.find((i) => i.sub === id.sub)!;
      x.fallidos = n;
      if (bloquear) {
        x.bloqueada = true;
        x.bloqueadaEn = this.relojService.ahora();
      }
    });
    const base = { actor: '(sin sesión)', sujeto: id.nombre, sujetoSub: id.sub, unidad: id.unidad, ip: IP_LOCAL, dispositivo: disp };
    this.bitacoraService.registrar({
      ...base,
      tipo: 'intento_fallido',
      detalle: `${motivo} (intento ${n} de ${pol.intentos}).`,
      resultado: 'fallido',
    });
    if (bloquear) {
      this.bitacoraService.registrar({
        ...base,
        actor: 'Sistema',
        tipo: 'bloqueo',
        detalle: `Cuenta bloqueada al llegar a ${pol.intentos} intentos fallidos. Origen: ${IP_LOCAL} · ${disp}.`,
        resultado: 'ok',
      });
      this.buzonService.enviar({
        para: id.correo,
        asunto: 'Tu cuenta del SGI-PAE se bloqueó',
        cuerpo: `Hola, ${id.nombre}.\n\nTu cuenta se bloqueó por seguridad después de ${pol.intentos} intentos fallidos desde ${IP_LOCAL}.\n\nPara volver a ingresar, pide el desbloqueo al oficial de seguridad. Si no fuiste tú, avísale cuanto antes.`,
      });
    }
    return { bloqueada: bloquear, restantes: Math.max(0, pol.intentos - n) };
  }
}

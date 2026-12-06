import { inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { IdpStore } from '@core/estado/idp.store';
import { RelojService } from '@core/tiempo/reloj.service';
import { PermisosService } from '@features/permisos/services/permisos.service';
import { exigirMotivo } from '@shared/utils/motivo.util';
import { ClienteOidc } from '../models/cliente-oidc.model';
import { ConsultaAplicativosService } from './consulta-aplicativos.service';

@Injectable({ providedIn: 'root' })
export class AplicativosService {
  private readonly idpStore = inject(IdpStore);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly permisosService = inject(PermisosService);
  private readonly relojService = inject(RelojService);

  ordenarClientes(ids: string[], actor: Actor): void {
    const actuales = this.idpStore.valor().clientes.map((c) => c.clientId);
    if (ids.length !== actuales.length || new Set(ids).size !== ids.length || ids.some((id) => !actuales.includes(id)))
      throw new Error('La lista de aplicativos cambió mientras ordenabas. Vuelve a intentarlo.');
    if (ids.every((id, k) => id === actuales[k])) return;
    this.idpStore.mutar((e) => (e.clientes = ids.map((id) => e.clientes.find((c) => c.clientId === id)!)));
    this.bitacoraService.registrarAdmin(
      'aplicativo',
      actor,
      `Cambió el orden de los aplicativos: ${ids.map((id, k) => `${k + 1}. ${this.consultaAplicativosService.cliente(id)?.nombre ?? id}`).join(', ')}.`,
      { antes: actuales.join(' · '), despues: ids.join(' · ') },
    );
  }

  guardarCliente(c: ClienteOidc, actor: Actor): void {
    const existe = !!this.consultaAplicativosService.cliente(c.clientId);
    const antes = this.consultaAplicativosService.cliente(c.clientId);
    this.idpStore.mutar((e) => {
      const i = e.clientes.findIndex((x) => x.clientId === c.clientId);
      if (i >= 0) {
        const { estado, baja, motivoBaja } = e.clientes[i];
        e.clientes[i] = { ...c, estado, baja, motivoBaja };
      } else e.clientes.push(c);
    });
    this.bitacoraService.registrarAdmin(
      'aplicativo',
      actor,
      existe
        ? `Actualizó el aplicativo ${c.nombre} (${c.clientId}).`
        : `Registró el aplicativo ${c.nombre} (${c.clientId}) con PKCE obligatorio y sin pantalla de consentimiento.`,
      {
        sujeto: c.nombre,
        aplicativo: c.clientId,
        antes: antes ? `retorno: ${antes.uris.join(', ')}` : undefined,
        despues: `retorno: ${c.uris.join(', ')}`,
      },
    );
  }

  alternarCliente(clientId: string, motivo: string, actor: Actor): void {
    const c = this.consultaAplicativosService.cliente(clientId);
    if (!c) throw new Error('El aplicativo ya no existe.');
    const m = exigirMotivo(motivo);
    const estado = c.estado === 'activo' ? 'inactivo' : 'activo';
    this.idpStore.mutar((e) => {
      const x = e.clientes.find((y) => y.clientId === clientId)!;
      x.estado = estado;
      x.baja = estado === 'inactivo' ? this.relojService.ahora() : undefined;
      x.motivoBaja = estado === 'inactivo' ? m : undefined;
    });
    this.bitacoraService.registrarAdmin(
      'aplicativo',
      actor,
      estado === 'activo'
        ? `Volvió a activar el aplicativo ${c.nombre}. Motivo: ${m}.`
        : `Dio de baja el aplicativo ${c.nombre}. Nadie puede entrar hasta que se active. Motivo: ${m}.`,
      {
        sujeto: c.nombre,
        aplicativo: clientId,
        antes: c.estado === 'activo' ? 'activo' : 'de baja',
        despues: estado === 'activo' ? 'activo' : 'de baja',
      },
    );
  }

  ordenarAplicativos(ids: string[], actor: Actor): void {
    if (!this.permisosService.contexto(actor.sub).permisos.has('aplicativos')) {
      this.permisosService.denegar(actor, 'cambiar el orden de los aplicativos');
      throw new Error('No tienes permiso para ordenar los aplicativos.');
    }
    this.ordenarClientes(ids, actor);
  }
}

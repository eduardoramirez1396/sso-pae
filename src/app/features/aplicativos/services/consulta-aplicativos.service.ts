import { computed, inject, Injectable } from '@angular/core';
import { IdpStore } from '@core/estado/idp.store';
import { APP_CONSOLA } from '../data/conexion.data';
import { ClienteOidc } from '../models/cliente-oidc.model';

@Injectable({ providedIn: 'root' })
export class ConsultaAplicativosService {
  private readonly idpStore = inject(IdpStore);

  readonly clientes = computed(() => this.idpStore.valor().clientes);

  cliente(clientId: string): ClienteOidc | undefined {
    return this.idpStore.valor().clientes.find((c) => c.clientId === clientId);
  }

  nombreApp(clientId: string): string {
    return clientId === APP_CONSOLA.clientId ? APP_CONSOLA.nombre : (this.cliente(clientId)?.nombre ?? clientId);
  }

  deBaja(clientId: string): boolean {
    return this.cliente(clientId)?.estado === 'inactivo';
  }

  exigirActivo(clientId: string): void {
    if (this.deBaja(clientId)) throw new Error(`${this.cliente(clientId)!.nombre} está de baja. Actívalo primero.`);
  }
}

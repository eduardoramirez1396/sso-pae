import { computed, inject, Injectable } from '@angular/core';
import { IdpStore } from '@core/estado/idp.store';
import { Identidad, TipoDocumento } from '../models/identidad.model';

@Injectable({ providedIn: 'root' })
export class ConsultaUsuariosService {
  private readonly idpStore = inject(IdpStore);

  readonly identidades = computed(() => this.idpStore.valor().identidades);

  identidad(sub: string): Identidad | undefined {
    return this.idpStore.valor().identidades.find((i) => i.sub === sub);
  }

  porUsuario(identificador: string): Identidad | undefined {
    const t = identificador.trim().toLowerCase();
    return this.idpStore.valor().identidades.find((i) => i.usuario === t || i.correo.toLowerCase() === t);
  }

  duenoCorreo(correo: string, salvo?: string): Identidad | undefined {
    const t = correo.trim().toLowerCase();
    if (!t) return undefined;
    return this.idpStore
      .valor()
      .identidades.find(
        (i) => i.sub !== salvo && (i.usuario === t || i.correo.toLowerCase() === t || i.correoPersonal?.toLowerCase() === t),
      );
  }

  porDocumento(tipo: TipoDocumento, numero: string): Identidad | undefined {
    const n = numero.replace(/\s+/g, '').toUpperCase();
    return n
      ? this.idpStore
          .valor()
          .identidades.find((i) => i.tipoDocumento === tipo && i.numeroDocumento === n && !(i.estado === 'baja' && i.rechazada))
      : undefined;
  }
}

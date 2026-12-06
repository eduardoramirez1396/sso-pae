import { inject, Injectable } from '@angular/core';
import { Jwk } from '@core/cripto/jwt.model';
import { IdpStore } from '@core/estado/idp.store';
import { ClaveFirma } from '../models/clave-firma.model';

@Injectable({ providedIn: 'root' })
export class LlavesFirmaService {
  private readonly idpStore = inject(IdpStore);

  claveActiva(): ClaveFirma {
    return this.idpStore.valor().claves.find((c) => c.estado === 'activa')!;
  }

  jwks(): { keys: Jwk[] } {
    return {
      keys: this.idpStore
        .valor()
        .claves.filter((c) => c.estado !== 'retirada')
        .map((c) => ({ kty: 'EC', crv: 'P-256', x: c.publica.x!, y: c.publica.y!, kid: c.kid, use: 'sig', alg: 'ES256' })),
    };
  }
}

import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { pestana } from '../almacenamiento/almacenamiento.util';
import { BitacoraService } from '../auditoria/bitacora.service';
import { IP_LOCAL } from '../config/sistema.config';
import { tokenAleatorio } from '../cripto/aleatorio.util';
import { TipoRef } from './ref.model';

@Injectable({ providedIn: 'root' })
export class RefsService {
  private readonly bitacoraService = inject(BitacoraService);
  private readonly router = inject(Router);

  private mapa = pestana.leer<Record<string, { tipo: TipoRef; id: string }>>('refs', {});
  private inverso = new Map<string, string>(Object.entries(this.mapa).map(([k, v]) => [`${v.tipo}:${v.id}`, k]));

  de(tipo: TipoRef, id: string): string {
    const clave = `${tipo}:${id}`;
    const existente = this.inverso.get(clave);
    if (existente) return existente;
    const token = tokenAleatorio(12);
    this.mapa[token] = { tipo, id };
    this.inverso.set(clave, token);
    pestana.guardar('refs', this.mapa);
    return token;
  }

  resolver(tipo: TipoRef, token: string | undefined | null): string | null {
    if (!token) return null;
    const r = this.mapa[token];
    return r && r.tipo === tipo ? r.id : null;
  }

  rechazar(token: string | undefined | null, actor: { nombre: string; sub: string } | null): void {
    this.bitacoraService.registrar({
      tipo: 'acceso_denegado',
      actor: actor?.nombre ?? '(sin sesión)',
      actorSub: actor?.sub,
      ip: IP_LOCAL,
      detalle: `Referencia no válida en la dirección (${String(token ?? '').slice(0, 24)}): posible manipulación de la URL.`,
      resultado: 'denegado',
    });
    void this.router.navigate(['/acceso-denegado'], { queryParams: { motivo: 'referencia' } });
  }
}

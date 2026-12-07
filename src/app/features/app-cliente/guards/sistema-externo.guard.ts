import { inject } from '@angular/core';
import { CanActivateFn } from '@angular/router';
import { esExterna } from '@core/navegacion/ir-a.util';
import { ConsultaAplicativosService } from '@features/aplicativos/services/consulta-aplicativos.service';

// Un sistema con dirección propia, como el motor de reglas, no se simula aquí: se abre allá.
// En iss se le dice qué ingreso único lo abre, y él empieza el ingreso.
export const sistemaExterno: CanActivateFn = (ruta) => {
  const c = inject(ConsultaAplicativosService).cliente(String(ruta.paramMap.get('clientId')));
  if (!c?.ejecutable || !esExterna(c.inicio)) return true;
  location.assign(`${c.inicio}?iss=${encodeURIComponent(location.origin)}`);
  return false;
};

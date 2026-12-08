import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { ItemMenu } from '@core/interfaz/interfaz.model';
import { InterfazService } from '@core/interfaz/interfaz.service';
import { SesionService } from '@features/ingreso/services/sesion.service';
import { mensajeError } from '@shared/utils/mensaje-error.util';
import { Regla } from '../models/regla.model';
import { textoFaltan } from '../utils/revisar.util';
import { ultima } from '../utils/version.util';
import { ReglasService } from './reglas.service';

type Paso = 'aprobar' | 'pedir' | 'publicar' | 'editar';

// Qué se puede hacer con una regla según su estado y el perfil. Sirve para sus botones y para el clic derecho.
@Injectable({ providedIn: 'root' })
export class AccionesReglaService {
  private readonly reglasService = inject(ReglasService);
  private readonly sesionService = inject(SesionService);
  private readonly interfazService = inject(InterfazService);
  private readonly router = inject(Router);

  private readonly aprueba = () => this.sesionService.puede('REG/REG/APR');
  private readonly edita = () => this.sesionService.puede('REG/REG/MOD');
  private readonly publica = () => this.sesionService.puede('REG/REG/PUB');

  siguiente(r: Regla): { id: Paso; t: string; icono: string } | null {
    const v = ultima(r);
    if (!r.activa) return null;
    if (v.estado === 'borrador' && this.aprueba() && !this.reglasService.esMia(r)) return { id: 'aprobar', t: 'Aprobar', icono: 'check' };
    if (v.estado === 'borrador' && !v.pedida && this.edita()) return { id: 'pedir', t: 'Pedir aprobación', icono: 'enviar' };
    if (v.estado === 'aprobada' && this.publica()) return { id: 'publicar', t: 'Publicar', icono: 'rayo' };
    if (v.estado === 'publicada' && this.edita()) return { id: 'editar', t: 'Editar', icono: 'lapiz' };
    return null;
  }

  puedeDevolver(r: Regla): boolean {
    const v = ultima(r);
    return r.activa && this.aprueba() && !this.reglasService.esMia(r) && (!!v.pedida || v.estado === 'aprobada');
  }

  puedeSeguir(r: Regla): boolean {
    return !!ultima(r).pedida && this.edita() && (!this.aprueba() || this.reglasService.esMia(r));
  }

  // Podría aprobarla si no la hubiera preparado.
  esperaOtra(r: Regla): boolean {
    return r.activa && !!ultima(r).pedida && this.aprueba() && this.reglasService.esMia(r);
  }

  deCuidado(r: Regla): ItemMenu[] {
    const v = ultima(r);
    const l: ItemMenu[] = [];
    if (r.activa && v.estado === 'borrador' && v.n > 1 && this.edita())
      l.push({ id: 'descartar', etiqueta: `Descartar la versión ${v.n}`, icono: 'papelera', tono: 'peligro' });
    const publicada = r.versiones.some((x) => x.estado === 'publicada');
    if (publicada ? this.publica() : this.edita())
      l.push(
        r.activa
          ? { id: 'desactivar', etiqueta: 'Desactivar la regla', icono: 'pausa', tono: 'peligro' }
          : { id: 'activar', etiqueta: 'Activar la regla', icono: 'play' },
      );
    return l;
  }

  // Todo lo que se puede hacer sin abrirla. Cada pantalla agrega lo suyo en el medio.
  menu(r: Regla, propias: ItemMenu[] = []): ItemMenu[] {
    const s = this.siguiente(r);
    const faltan = s && ultima(r).estado === 'borrador' ? textoFaltan(this.reglasService.revisar(ultima(r)).faltan) : '';
    const separar = (l: ItemMenu[]) => l.map((x, k) => (k ? x : { ...x, separa: true }));
    return [
      { id: 'abrir', etiqueta: 'Abrir', icono: 'entrar' },
      ...(s ? [{ id: s.id, etiqueta: s.t, icono: s.icono, ...(faltan ? { deshabilitado: true, ayuda: faltan } : {}) }] : []),
      ...(this.puedeDevolver(r) ? [{ id: 'devolver', etiqueta: 'Devolver para corregir', icono: 'flecha-izq' }] : []),
      ...(this.puedeSeguir(r) ? [{ id: 'seguir', etiqueta: 'Seguir editando', icono: 'lapiz' }] : []),
      ...separar(propias),
      ...separar([
        ...(this.sesionService.puede('REG/REG/REG') ? [{ id: 'duplicar', etiqueta: 'Duplicar', icono: 'copiar' }] : []),
        { id: 'historial', etiqueta: 'Ver su historial', icono: 'historial' },
      ]),
      ...separar(this.deCuidado(r)),
    ];
  }

  hacer(id: string, codigo: string): void {
    const ir = (paso?: string) => void this.router.navigate(['/reglas', codigo, ...(paso ? [paso] : [])]);
    switch (id) {
      case 'abrir':
        return ir();
      case 'historial':
        return void this.router.navigate(['/reglas', codigo], { queryParams: { ver: 'versiones' } });
      case 'aprobar':
        return void this.intentar(() => this.reglasService.aprobar(codigo), 'Se aprobó. Falta publicarla.');
      case 'pedir':
        return void this.intentar(() => this.reglasService.pedirAprobacion(codigo), 'Se envió para aprobar.');
      case 'seguir':
        return void this.intentar(() => this.reglasService.retirarPedido(codigo), 'Ya puedes seguir editando.');
      case 'editar': {
        const n = ultima(this.reglasService.regla(codigo)!).n;
        if (this.intentar(() => this.reglasService.nuevaVersion(codigo), `Estás en la versión ${n + 1}. La ${n} sigue rigiendo.`)) ir();
        return;
      }
      case 'duplicar': {
        const r = this.duplicar(codigo);
        if (r) void this.router.navigate(['/reglas', r.codigo]);
        return;
      }
      default:
        ir(id);
    }
  }

  duplicar(codigo: string): Regla | undefined {
    let r: Regla | undefined;
    this.intentar(() => (r = this.reglasService.duplicar(codigo)), 'Se duplicó la regla.');
    return r;
  }

  private intentar(fn: () => void, aviso: string): boolean {
    try {
      fn();
      this.interfazService.avisar(aviso);
      return true;
    } catch (e) {
      this.interfazService.avisar(mensajeError(e), 'peligro');
      return false;
    }
  }
}

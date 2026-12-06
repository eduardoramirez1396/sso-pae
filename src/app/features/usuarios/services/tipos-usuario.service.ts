import { computed, inject, Injectable } from '@angular/core';
import { IdpStore } from '@core/estado/idp.store';
import { sinTildes, textoCatalogo } from '@shared/utils/texto.util';
import { TIPOS_USUARIO } from '../data/tipos-usuario.data';
import { TipoUsuario, TipoUsuarioId } from '../models/tipo-usuario.model';

@Injectable({ providedIn: 'root' })
export class TiposUsuarioService {
  private readonly idpStore = inject(IdpStore);

  readonly tipos = computed<TipoUsuario[]>(() => {
    const guardados = this.idpStore.valor().tiposUsuario ?? [];
    return [
      ...TIPOS_USUARIO.map((t) => guardados.find((g) => g.id === t.id) ?? t),
      ...guardados.filter((g) => !TIPOS_USUARIO.some((t) => t.id === g.id)),
    ];
  });
  readonly activos = computed(() => this.tipos().filter((t) => !t.inactivo));

  readonly nombre = (id: string): string => this.tipo(id)?.nombre ?? id;
  readonly esExterno = (id: TipoUsuarioId): boolean => this.tipo(id)?.externo ?? true;

  tipo(id: string): TipoUsuario | undefined {
    return this.tipos().find((t) => t.id === id);
  }

  nombres(ids: string[]): string {
    return ids.map(this.nombre).join(', ');
  }

  esActivo(id: TipoUsuarioId): boolean {
    return this.activos().some((t) => t.id === id);
  }

  problemaNombre(nombre: string, excluir?: TipoUsuarioId): string {
    const v = textoCatalogo(nombre);
    if (!v) return 'Escribe el nombre.';
    if (v.length < 3) return 'Usa al menos 3 letras.';
    if (v.length > 40) return 'Usa como máximo 40 caracteres.';
    if (!/^[\p{L}\d][\p{L}\d .,()/-]*$/u.test(v)) return 'Usa solo letras, números, espacios y . , ( ) / -';
    const igual = this.tipos().find((t) => t.id !== excluir && sinTildes(t.nombre) === sinTildes(v));
    if (!igual) return '';
    return igual.inactivo
      ? `Ya existe y está desactivado: ${igual.nombre}. Actívalo en lugar de crear otro.`
      : `Ya existe: ${igual.nombre}.`;
  }
}

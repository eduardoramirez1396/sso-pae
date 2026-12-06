import { signal, WritableSignal } from '@angular/core';

/**
 * Todo vive en el navegador. Cada servicio simulado guarda su parte en una clave propia de
 * localStorage, como si fueran esquemas separados: idp, seg, aud (bitácora) y lo externo
 * (buzón y teléfono de la persona). Las pestañas se sincronizan con el evento storage.
 */
const PREFIJO = 'sgi-sso:v4:';

export function leer<T>(clave: string, porDefecto: T): T {
  try {
    const crudo = localStorage.getItem(PREFIJO + clave);
    return crudo == null ? porDefecto : (JSON.parse(crudo) as T);
  } catch {
    return porDefecto;
  }
}

export function guardar(clave: string, valor: unknown): void {
  localStorage.setItem(PREFIJO + clave, JSON.stringify(valor));
}

export function borrar(clave: string): void {
  localStorage.removeItem(PREFIJO + clave);
}

export function escucharCambios<T>(clave: string, fn: (valor: T | null) => void): void {
  window.addEventListener('storage', (e) => {
    if (e.key === PREFIJO + clave) fn(e.newValue ? (JSON.parse(e.newValue) as T) : null);
    if (e.key === null) fn(null);
  });
}

/** Lo que vive solo en esta pestaña (por ejemplo, el verificador PKCE en curso). */
export const pestana = {
  leer<T>(clave: string, porDefecto: T): T {
    try {
      const crudo = sessionStorage.getItem(PREFIJO + clave);
      return crudo == null ? porDefecto : (JSON.parse(crudo) as T);
    } catch {
      return porDefecto;
    }
  },
  guardar(clave: string, valor: unknown): void {
    sessionStorage.setItem(PREFIJO + clave, JSON.stringify(valor));
  },
  borrar(clave: string): void {
    sessionStorage.removeItem(PREFIJO + clave);
  },
};

/**
 * Una sola vez por navegador: quita las comillas angulares de lo que ya estaba guardado
 * (bitácora, solicitudes, políticas…). La interfaz ya no las usa.
 */
export function quitarComillasGuardadas(): void {
  const marca = PREFIJO + 'sin-comillas';
  if (localStorage.getItem(marca)) return;
  for (const almacen of [localStorage, sessionStorage]) {
    for (const k of Object.keys(almacen).filter((x) => x.startsWith(PREFIJO))) {
      const v = almacen.getItem(k);
      if (v && /[\u00ab\u00bb]/.test(v)) almacen.setItem(k, v.replace(/[\u00ab\u00bb]/g, ''));
    }
  }
  localStorage.setItem(marca, '1');
}

export function borrarTodo(): void {
  for (const almacen of [localStorage, sessionStorage]) {
    Object.keys(almacen)
      .filter((k) => k.startsWith(PREFIJO))
      .forEach((k) => almacen.removeItem(k));
  }
}

/** Una porción de estado persistida, con copia defensiva en cada cambio. */
export class Almacen<T> {
  readonly valor: WritableSignal<T>;

  constructor(
    private readonly clave: string,
    inicial: () => T,
  ) {
    this.valor = signal(leer<T | null>(clave, null) ?? inicial());
    escucharCambios<T>(clave, (v) => this.valor.set(v ?? inicial()));
  }

  mutar(fn: (borrador: T) => void): void {
    const copia = structuredClone(this.valor());
    fn(copia);
    this.valor.set(copia);
    guardar(this.clave, copia);
  }

  fijar(v: T): void {
    this.valor.set(v);
    guardar(this.clave, v);
  }

  existe(): boolean {
    return localStorage.getItem(PREFIJO + this.clave) != null;
  }
}

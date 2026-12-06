export const PREFIJO = 'sgi-sso:v4:';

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

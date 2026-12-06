import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TiposUsuarioService } from '@features/usuarios/services/tipos-usuario.service';
import { Icono } from '@shared/ui/icono/icono';
import { OpcionSelector } from '@shared/ui/selector/opcion-selector.model';
import { Selector } from '@shared/ui/selector/selector';
import { ModuloApp } from '../../../models/estructura.model';
import { ConsultaAplicativosService } from '../../../services/consulta-aplicativos.service';
import { PerfilesService } from '../../../services/perfiles.service';
import { FilaOpcion, filasDe, rutasDe } from '../../../utils/estructura.util';
import { AplicativoFormularioStore } from '../aplicativo-formulario.store';
import { PerfilAsistente } from '../perfil-asistente.model';

@Component({
  selector: 'app-paso-perfiles',
  imports: [Icono, Selector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './paso-perfiles.html',
  host: { class: 'block' },
})
export class PasoPerfiles {
  private readonly consultaAplicativosService = inject(ConsultaAplicativosService);
  private readonly perfilesService = inject(PerfilesService);
  private readonly tiposUsuarioService = inject(TiposUsuarioService);
  protected readonly formulario = inject(AplicativoFormularioStore);

  protected readonly PRESETS = [
    { id: 'todo', t: 'Todo' },
    { id: 'lectura', t: 'Consultar y exportar' },
    { id: 'consulta', t: 'Solo consultar' },
    { id: 'nada', t: 'Nada' },
  ] as const;
  protected readonly tiposUsuario = computed<OpcionSelector[]>(() =>
    this.tiposUsuarioService.activos().map((t) => ({
      valor: t.id,
      etiqueta: t.nombre,
      grupo: t.externo ? 'Externos' : 'Internos',
    })),
  );
  protected readonly plantillas = computed<OpcionSelector[]>(() => {
    const vistos = new Set(this.formulario.perfiles().map((p) => p.nombre.toLowerCase()));
    return this.perfilesService
      .catalogo()
      .filter((p) => p.app !== 'consola')
      .filter((p) => !vistos.has(p.nombre.toLowerCase()) && !!vistos.add(p.nombre.toLowerCase()))
      .map((p) => ({
        valor: p.nombre,
        etiqueta: p.nombre,
        detalle: p.descripcion,
        grupo: `Usado en ${this.consultaAplicativosService.cliente(p.app)?.nombre ?? p.app}`,
      }));
  });

  protected nombresTipos(t: string[]): string {
    return t.length ? this.tiposUsuarioService.nombres(t) : 'sin tipo de usuario';
  }

  protected esPreset(p: PerfilAsistente, id: string): boolean {
    const a = new Set(this.formulario.validos(p));
    const b = this.formulario.preset(id);
    return a.size === b.length && b.every((x) => a.has(x));
  }

  protected aplicarPreset(pi: number, id: string): void {
    this.editarPerfil(pi, { permisos: this.formulario.preset(id) });
  }

  protected editarPerfil(pi: number, cambio: Partial<PerfilAsistente>): void {
    this.formulario.perfiles.update((l) => l.map((p, i) => (i === pi ? { ...p, ...cambio } : p)));
  }

  protected alternarPermiso(pi: number, r: string): void {
    const p = this.formulario.perfiles()[pi];
    this.editarPerfil(pi, { permisos: p.permisos.includes(r) ? p.permisos.filter((x) => x !== r) : [...p.permisos, r] });
  }

  protected filas(m: ModuloApp): FilaOpcion[] {
    return filasDe(m);
  }

  protected moduloCompleto(p: PerfilAsistente, m: ModuloApp): boolean {
    const del = rutasDe([m]);
    return del.every((r) => p.permisos.includes(r));
  }

  protected alternarModulo(pi: number, m: ModuloApp): void {
    const p = this.formulario.perfiles()[pi];
    const del = rutasDe([m]);
    this.editarPerfil(pi, {
      permisos: this.moduloCompleto(p, m) ? p.permisos.filter((r) => !del.includes(r)) : [...new Set([...p.permisos, ...del])],
    });
  }

  protected agregarPerfil(v: string, sel: Selector): void {
    if (!v) return;
    const plantilla = this.perfilesService.catalogo().find((p) => p.nombre === v && p.app !== 'consola');
    const id = `pf-${Math.random().toString(36).slice(2, 8)}`;
    this.formulario.perfiles.update((l) => [
      ...l,
      { id, nombre: v, tipos: plantilla ? [...plantilla.tipos] : ['personal_pae'], permisos: this.formulario.preset('consulta') },
    ]);
    this.formulario.abierto.set(id);
    setTimeout(() => sel.valor.set(''));
  }

  protected quitarPerfil(pi: number): void {
    this.formulario.perfiles.update((l) => l.filter((_, i) => i !== pi));
  }
}

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { BorradoresService } from '@core/navegacion/borradores.service';
import { AccionesService } from '@features/confirmaciones/services/acciones.service';
import { AreaTexto } from '@shared/ui/area-texto/area-texto';
import { Icono } from '@shared/ui/icono/icono';
import { FACTORES_POLITICA, NUMEROS_POLITICA, PRIMERA_CLAVE, SUSTENTOS_POLITICA } from '../../../data/opciones-politica.data';
import { BorradorPolitica } from '../../../models/borrador-politica.model';
import { Politica } from '../../../models/politica.model';
import { conReglaDocumento } from '../../../utils/politica.util';
import { PoliticaEditorStore } from '../politica-editor.store';

@Component({
  selector: 'app-formulario-politica',
  imports: [AreaTexto, FormsModule, Icono, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './formulario-politica.html',
  host: { class: 'contents' },
})
export class FormularioPolitica {
  private readonly accionesService = inject(AccionesService);
  private readonly borradoresService = inject(BorradoresService);
  private readonly router = inject(Router);
  protected readonly editor = inject(PoliticaEditorStore);

  protected readonly cerrarSesiones = signal(false);
  protected readonly SUSTENTOS = SUSTENTOS_POLITICA;
  protected readonly numeros = NUMEROS_POLITICA;
  protected readonly PRIMERA_CLAVE = PRIMERA_CLAVE;
  protected readonly factores = FACTORES_POLITICA;

  protected descartar(): void {
    this.editor.b.set({ ...structuredClone(this.editor.actual()!), primeraClave: this.editor.actual()!.primeraClave ?? 'enlace' });
    this.editor.restaurando.set(null);
    this.editor.subioFactor.set(false);
    this.editor.sustento.set('');
    this.editor.error.set('');
  }

  protected cambiar<K extends keyof Politica>(k: K, v: Politica[K]): void {
    const subio = k === 'primeraClave' && v === 'documento' && this.editor.b().dobleFactor !== 'obligatorio';
    this.editor.b.update((p) => conReglaDocumento({ ...p, [k]: v }));
    if (k === 'primeraClave') this.editor.subioFactor.set(subio);
  }

  protected elegirFactor(v: Politica['dobleFactor'], ev: Event): void {
    this.cambiar('dobleFactor', v);
    const grupo = (ev.target as HTMLInputElement).closest('fieldset')?.querySelectorAll<HTMLInputElement>('input[name=df]') ?? [];
    for (const r of grupo) r.checked = r.value === this.editor.b().dobleFactor;
  }

  protected metodo(m: 'correo' | 'app'): void {
    const l = this.editor.b().metodos;
    this.cambiar('metodos', l.includes(m) ? l.filter((x) => x !== m) : [...l, m]);
  }

  protected continuar(): void {
    this.editor.error.set('');
    const p = this.editor.b();
    if (!p.metodos.length) return this.editor.error.set('Elige al menos un método de segundo factor.');
    if (p.primeraClave === 'documento' && p.dobleFactor !== 'obligatorio')
      return this.editor.error.set('Si la primera contraseña es el número de documento, el doble factor tiene que ser obligatorio.');
    if (p.inactividadMin >= p.sesionMin) return this.editor.error.set('La inactividad debe ser menor que la duración de la sesión.');
    if (this.editor.sustento().trim().length < 10) return this.editor.error.set('Escribe el sustento (al menos 10 caracteres).');
    const { version: _v, publicada: _p, autor: _a, ...resto } = p;
    const borrador: BorradorPolitica = {
      politica: { ...resto, sustento: this.editor.sustento().trim() },
      cerrarSesiones: this.cerrarSesiones(),
    };
    void this.router.navigateByUrl(this.accionesService.url('publicar-politica', this.borradoresService.guardar('politica', borrador)));
  }
}

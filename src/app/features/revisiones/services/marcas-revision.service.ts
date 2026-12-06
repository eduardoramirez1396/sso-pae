import { Injectable } from '@angular/core';
import { DecisionRevision } from '../models/revision.model';

@Injectable({ providedIn: 'root' })
export class MarcasRevisionService {
  private readonly marcas = new Map<string, Record<string, DecisionRevision>>();

  de(revision: string): Record<string, DecisionRevision> {
    return this.marcas.get(revision) ?? {};
  }

  guardar(revision: string, marcas: Record<string, DecisionRevision>): void {
    this.marcas.set(revision, marcas);
  }

  borrar(revision: string): void {
    this.marcas.delete(revision);
  }
}

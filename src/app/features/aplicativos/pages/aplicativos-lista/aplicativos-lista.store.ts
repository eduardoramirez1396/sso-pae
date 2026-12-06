import { Injectable, signal } from '@angular/core';

@Injectable()
export class AplicativosListaStore {
  readonly ordenando = signal(false);
  readonly orden = signal<string[]>([]);
}

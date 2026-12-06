import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, model, signal } from '@angular/core';
import {
  BANDADAS,
  COLORES_ARCOIRIS,
  ESTRELLAS_FIJAS,
  ESTRELLAS_FUGACES,
  ESTRELLAS_VIVAS,
  MOMENTOS,
  NUBES,
  RAYOS,
} from '../../data/cielo.data';
import { Momento } from '../../models/momento.model';
import { mecer } from '../../utils/mecer.util';
import { esOscuro } from '../../utils/momento.util';
import { vibrar } from '../../utils/vibrar.util';

const TOQUES_PARA_LLOVER = 3;
const MS_ENTRE_TOQUES = 2_500;
const MS_LLUVIA = 13_000;
const MS_ARCOIRIS = 12_000;
const MS_RAFAGA = 4_500;

@Component({
  selector: 'app-cielo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cielo', '[class.lloviendo]': 'lluvia()', 'aria-hidden': 'true' },
  templateUrl: './cielo.html',
})
export class Cielo {
  readonly momento = input.required<Momento>();
  readonly lluvia = model(false);

  protected readonly MOMENTOS = MOMENTOS;
  protected readonly rayos = RAYOS;
  protected readonly fijas = ESTRELLAS_FIJAS;
  protected readonly vivas = ESTRELLAS_VIVAS;
  protected readonly fugaces = ESTRELLAS_FUGACES;
  protected readonly nubes = NUBES;
  protected readonly bandadas = BANDADAS;
  protected readonly colores = COLORES_ARCOIRIS;
  protected readonly oscuro = computed(() => esOscuro(this.momento()));
  protected readonly arcoiris = signal(false);
  protected readonly rafaga = signal(false);
  private readonly temporizadores = new Set<ReturnType<typeof setTimeout>>();
  private toques = 0;
  private ultimoToque = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.temporizadores.forEach(clearTimeout));
  }

  protected tocarNube(nube: HTMLElement, dibujo: Element): void {
    vibrar(dibujo, 3, 1400);
    this.soltarGotas(nube);
    const ahora = performance.now();
    this.toques = ahora - this.ultimoToque < MS_ENTRE_TOQUES ? this.toques + 1 : 1;
    this.ultimoToque = ahora;
    if (this.toques >= TOQUES_PARA_LLOVER && !this.lluvia()) this.llover();
  }

  protected tocarLuna(): void {
    if (this.rafaga()) return;
    this.rafaga.set(true);
    this.luego(MS_RAFAGA, () => this.rafaga.set(false));
  }

  protected tocarSol(sol: Element): void {
    sol.querySelector('.rayos')?.animate({ rotate: ['0deg', '180deg'] }, { duration: 3200, easing: 'cubic-bezier(.35,0,.15,1)' });
    mecer(sol, 0, 1800, 0.16);
    sol.querySelector('.carita')?.animate({ opacity: [0, 1, 1, 0] }, { duration: 4200, easing: 'ease-in-out' });
  }

  private soltarGotas(nube: HTMLElement): void {
    nube
      .querySelectorAll('i')
      .forEach((gota, i) =>
        gota.animate(
          { opacity: [0, 0.9, 0.9, 0], translate: ['0 0', '0 1.2rem', '0 3.4rem', '0 6rem'] },
          { duration: 1100, delay: 200 + ((i * 5) % 6) * 110, easing: 'ease-in' },
        ),
      );
  }

  private llover(): void {
    this.toques = 0;
    this.arcoiris.set(false);
    this.lluvia.set(true);
    this.luego(MS_LLUVIA, () => this.escampar());
  }

  private escampar(): void {
    this.lluvia.set(false);
    if (this.oscuro()) return this.tocarLuna();
    this.arcoiris.set(true);
    this.luego(MS_ARCOIRIS, () => this.arcoiris.set(false));
  }

  private luego(ms: number, hacer: () => void): void {
    const t = setTimeout(() => {
      this.temporizadores.delete(t);
      hacer();
    }, ms);
    this.temporizadores.add(t);
  }
}

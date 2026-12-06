import { InjectionToken } from '@angular/core';
import { Actor } from './actor.model';

export const ACTOR_ACTUAL = new InjectionToken<() => Actor | null>('ACTOR_ACTUAL');

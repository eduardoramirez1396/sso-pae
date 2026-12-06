import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: '[app-paneton]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './paneton.html',
})
export class Paneton {}

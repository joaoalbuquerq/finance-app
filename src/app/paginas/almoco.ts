import { Component } from '@angular/core';
import { PoteView } from '../shared/pote-view';
import { POTE_ALMOCO } from '../core/models';

@Component({
  selector: 'app-almoco',
  imports: [PoteView],
  template: `
    <div class="tela">
      <header class="tela__topo">
        <div>
          <h1 class="tela__titulo">Almoço</h1>
          <p class="tela__sub">Dia sem gasto vira saldo para amanhã</p>
        </div>
      </header>
      <app-pote-view [poteId]="id" />
    </div>
  `,
})
export class Almoco {
  readonly id = POTE_ALMOCO;
}

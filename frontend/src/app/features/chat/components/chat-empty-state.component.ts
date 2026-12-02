import { Component, output } from '@angular/core';
import { IconComponent } from '../../../shared/components/icon.component';

const SUGGESTIONS = [
  '¿Qué productos están por debajo del stock mínimo?',
  'Muéstrame los 10 productos más vendidos',
  'Muéstrame las ventas por meses',
  'Evolución del inventario en los últimos seis meses',
  '¿Qué artículos tienen riesgo de quedarse sin existencias?',
  '¿Qué productos llevan más de 90 días sin venderse?',
  '¿Qué cantidad deberíamos comprar para el próximo mes?',
  '¿Qué productos tienen mayor rotación?',
];

@Component({
  selector: 'app-chat-empty-state',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="row bot">
      <div class="avatar"><app-icon name="box" [size]="18" /></div>
      <div class="stack"><div class="welcome">¡Hola! Soy tu asistente inteligente de inventario. ¿En qué puedo ayudarte hoy?</div></div>
    </div>
    <div class="chips">
      @for (suggestion of suggestions; track suggestion) {
        <button class="chip" (click)="suggestionSelected.emit(suggestion)">{{ suggestion }}</button>
      }
    </div>
  `,
  styles: [`
    :host { display: flex; flex-direction: column; gap: 18px; }
    .row { display: flex; gap: 10px; align-items: flex-start; min-width: 0; }
    .avatar { flex: none; width: 34px; height: 34px; border-radius: 11px; background: var(--navy); color: #fff;
              display: grid; place-items: center; margin-top: 2px; }
    .stack { flex: 1; min-width: 0; }
    .welcome { background: var(--surface); border: 1px solid var(--line); border-radius: 4px 16px 16px 16px; padding: 12px 16px;
               box-shadow: var(--shadow); width: fit-content; font-size: 16px; color: var(--navy); font-weight: 500; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; padding-left: 44px; }
    .chip { background: var(--surface); border: 1px solid #c9dbff; color: var(--electric-600); border-radius: 999px;
            padding: 8px 14px; font-size: 14px; text-align: left; transition: background .15s, transform .15s; }
    .chip:hover { background: var(--ice); }
  `],
})
export class ChatEmptyStateComponent {
  readonly suggestionSelected = output<string>();
  readonly suggestions = SUGGESTIONS;
}

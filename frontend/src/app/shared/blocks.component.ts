import { Component, input } from '@angular/core';
import { Block, ChartBlock, KpisBlock, TableBlock, TextBlock } from '../core/models';
import { ChartComponent } from './chart.component';
import { DataTableComponent } from './data-table.component';

/** Renderiza los bloques que devuelve el asistente: texto, tabla, gráfico y KPIs. */
@Component({
  selector: 'app-blocks',
  standalone: true,
  imports: [ChartComponent, DataTableComponent],
  template: `
    @for (b of blocks(); track $index) {
      @switch (b.type) {
        @case ('text') {
          <div class="bubble" [class.me]="variant() === 'user'">
            @for (s of segments($any(b).content); track $index) {
              @if (s.bold) { <strong>{{ s.t }}</strong> } @else { {{ s.t }} }
            }
          </div>
        }
        @case ('table') {
          <div class="embed" [class.flat]="flat()">
            @if (asTable(b).title) { <h3>{{ asTable(b).title }}</h3> }
            <app-data-table [block]="asTable(b)" [pageSize]="10" />
          </div>
        }
        @case ('chart') {
          <div class="embed" [class.flat]="flat()">
            @if (asChart(b).title) { <h3>{{ asChart(b).title }}</h3> }
            <app-chart [block]="asChart(b)" />
          </div>
        }
        @case ('kpis') {
          <div class="kpis">
            @for (k of asKpis(b).items; track k.label) {
              <div class="kpi" [class]="'kpi ' + (k.tone ?? '')">
                <span class="label">{{ k.label }}</span>
                <strong>{{ k.value }}</strong>
                @if (k.hint) { <span class="hint">{{ k.hint }}</span> }
              </div>
            }
          </div>
        }
      }
    }
  `,
  styles: [`
    :host { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
    .bubble { background: var(--surface); border: 1px solid var(--line); border-radius: 4px 16px 16px 16px;
              padding: 10px 14px; box-shadow: var(--shadow); white-space: pre-wrap; width: fit-content; max-width: 100%; }
    .bubble.me { background: var(--bubble); border-color: #c9dbff; border-radius: 16px 4px 16px 16px; color: var(--navy); margin-left: auto; box-shadow: none; }
    .embed { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); box-shadow: var(--shadow);
             padding: 14px 16px; min-width: 0; }
    .embed.flat { border: 0; box-shadow: none; padding: 0; background: transparent; }
    h3 { font-size: 15px; margin-bottom: 10px; }
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; }
    .kpi { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 14px 16px;
           display: flex; flex-direction: column; box-shadow: var(--shadow); border-left: 4px solid var(--electric); }
    .kpi.warn { border-left-color: #f0a020; } .kpi.danger { border-left-color: var(--danger); } .kpi.good { border-left-color: var(--good); }
    .kpi .label { color: var(--muted); font-size: 13px; }
    .kpi strong { font-size: 24px; color: var(--navy); line-height: 1.25; margin-top: 2px; }
    .kpi .hint { color: var(--muted); font-size: 12.5px; }
  `],
})
export class BlocksComponent {
  blocks = input.required<Block[]>();
  variant = input<'bot' | 'user'>('bot');
  flat = input(false);

  asTable(b: Block) { return b as TableBlock; }
  asChart(b: Block) { return b as ChartBlock; }
  asKpis(b: Block) { return b as KpisBlock; }

  segments(content: string) {
    return content.split('**').map((t, i) => ({ t, bold: i % 2 === 1 }));
  }
}

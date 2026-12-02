import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { InsightsPage as Insights } from '../../../core/models';
import { BlocksComponent } from '../../../shared/components/blocks.component';

/** Panel de control y Análisis: mismas piezas (KPIs, gráficos, tablas) que el chat. */
@Component({
  selector: 'app-insights-page',
  standalone: true,
  imports: [BlocksComponent],
  template: `
    <div class="page">
      <div class="page-head"><h1>{{ title() }}</h1><p>{{ subtitle() }}</p></div>
      @if (error()) {
        <div class="card msg">No se pudieron cargar los datos. Comprueba que el backend está en marcha.</div>
      } @else if (!data()) {
        <div class="card msg">Calculando con Spark…</div>
      } @else {
        @if (data()!.kpis) { <app-blocks [blocks]="[data()!.kpis!]" /> }
        <div class="grid">
          @for (s of data()!.sections; track $index) {
            <section class="card" [class.wide]="s.wide"><app-blocks [blocks]="[s.block]" [flat]="true" /></section>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-top: 16px; }
    .wide { grid-column: 1 / -1; }
    .msg { color: var(--muted); }
    @media (max-width: 900px) { .grid { grid-template-columns: minmax(0, 1fr); } }
  `],
})
export class InsightsPage {
  private api = inject(ApiService);
  title = signal(''); subtitle = signal('');
  data = signal<Insights | null>(null);
  error = signal(false);

  constructor() {
    inject(ActivatedRoute).data.subscribe((d) => {
      this.title.set(d['title']); this.subtitle.set(d['subtitle']);
      this.data.set(null); this.error.set(false);
      this.api.insights(d['kind']).subscribe({ next: (r) => this.data.set(r), error: () => this.error.set(true) });
    });
  }
}

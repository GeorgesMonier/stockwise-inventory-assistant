import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { TableBlock } from '../../../core/models';
import { DataTableComponent } from '../../../shared/components/data-table.component';

@Component({
  selector: 'app-table-page',
  standalone: true,
  imports: [DataTableComponent],
  template: `
    <div class="page">
      <div class="page-head"><h1>{{ title() }}</h1><p>{{ subtitle() }}</p></div>
      <div class="card">
        @if (error()) { <p class="msg">No se pudieron cargar los datos. Comprueba que el backend está en marcha.</p> }
        @else if (!table()) { <p class="msg">Cargando…</p> }
        @else {
          <app-data-table [block]="table()!" [searchable]="true" [filterKey]="filterKey()" [filterLabel]="filterLabel()" [pageSize]="15" />
        }
      </div>
    </div>
  `,
  styles: ['.msg { color: var(--muted); margin: 0; }'],
})
export class TablePage {
  private api = inject(ApiService);
  title = signal(''); subtitle = signal('');
  filterKey = signal<string | null>(null); filterLabel = signal('Filtro');
  table = signal<TableBlock | null>(null);
  error = signal(false);

  constructor() {
    inject(ActivatedRoute).data.subscribe((d) => {
      this.title.set(d['title']); this.subtitle.set(d['subtitle']);
      this.filterKey.set(d['filterKey'] ?? null); this.filterLabel.set(d['filterLabel'] ?? 'Filtro');
      this.table.set(null); this.error.set(false);
      this.api.table(d['kind']).subscribe({ next: (t) => this.table.set(t), error: () => this.error.set(true) });
    });
  }
}

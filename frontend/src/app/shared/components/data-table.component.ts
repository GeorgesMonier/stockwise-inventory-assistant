import { Component, computed, input, signal } from '@angular/core';
import { TableBlock, Column } from '../../core/models';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-data-table',
  standalone: true,
  imports: [IconComponent],
  template: `
    @if (searchable() || filterKey()) {
      <div class="tools">
        @if (searchable()) {
          <input class="search" type="search" placeholder="Buscar…" aria-label="Buscar"
                 [value]="query()" (input)="query.set($any($event.target).value); page.set(0)">
        }
        @if (filterKey()) {
          <select aria-label="Filtrar" (change)="filter.set($any($event.target).value); page.set(0)">
            <option value="">{{ filterLabel() }}: todos</option>
            @for (o of options(); track o) { <option [value]="o">{{ o }}</option> }
          </select>
        }
        <span class="count">{{ filtered().length }} resultados</span>
        <button class="btn csv" (click)="exportCsv()"><app-icon name="download" [size]="16" /> CSV</button>
      </div>
    }
    <div class="scroll">
      <table>
        <thead>
          <tr>
            @for (c of block().columns; track c.key) {
              <th [class.num]="isNum(c)" (click)="sortBy(c.key)" [attr.aria-sort]="ariaSort(c.key)">
                {{ c.label }}<span class="arrow">{{ sortKey() === c.key ? (sortDir() === 1 ? '↑' : '↓') : '' }}</span>
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (r of visible(); track $index) {
            <tr>
              @for (c of block().columns; track c.key) {
                <td [class.num]="isNum(c)">
                  @if (c.kind === 'badge') {
                    <span class="badge" [class]="'badge ' + tone(r[c.key])">{{ r[c.key] }}</span>
                  } @else { {{ fmt(c, r[c.key]) }} }
                </td>
              }
            </tr>
          } @empty {
            <tr><td [attr.colspan]="block().columns.length" class="empty">No hay resultados con ese filtro.</td></tr>
          }
        </tbody>
      </table>
    </div>
    @if (pageSize() > 0 && filtered().length > pageSize()) {
      <div class="pager">
        <button class="btn" [disabled]="page() === 0" (click)="page.set(page() - 1)">Anterior</button>
        <span>Página {{ page() + 1 }} de {{ pages() }}</span>
        <button class="btn" [disabled]="page() + 1 >= pages()" (click)="page.set(page() + 1)">Siguiente</button>
      </div>
    }
  `,
  styles: [`
    :host { display: block; }
    .tools { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-bottom: 12px; }
    .search, select { border: 1px solid var(--line); border-radius: 10px; padding: 8px 12px; background: #fff; min-width: 0; }
    .search { flex: 1 1 220px; max-width: 340px; }
    .count { color: var(--muted); font-size: 13px; margin-left: auto; }
    .csv { display: inline-flex; gap: 6px; align-items: center; padding: 7px 12px; }
    .scroll { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th { text-align: left; font-weight: 600; color: var(--muted); font-size: 13px; padding: 9px 12px;
         border-bottom: 1px solid var(--line); white-space: nowrap; cursor: pointer; user-select: none; background: #fafbfe; }
    th:hover { color: var(--navy); }
    .arrow { margin-left: 4px; color: var(--electric); }
    td { padding: 9px 12px; border-bottom: 1px solid #eef2f8; white-space: nowrap; }
    tbody tr:hover { background: #f7faff; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .empty { text-align: center; color: var(--muted); padding: 24px; }
    .badge { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 12.5px; font-weight: 600; }
    .badge.danger { background: #fdecf2; color: var(--danger); }
    .badge.warn { background: #fff3dc; color: var(--warn); }
    .badge.good { background: #e3f6ee; color: var(--good); }
    .badge.info { background: var(--ice); color: var(--electric-600); }
    .badge.neutral { background: #eef1f6; color: var(--muted); }
    .pager { display: flex; justify-content: center; align-items: center; gap: 14px; margin-top: 12px; color: var(--muted); font-size: 13px; }
    .pager .btn { padding: 6px 12px; }
    .pager .btn:disabled { opacity: .45; cursor: default; }
  `],
})
export class DataTableComponent {
  block = input.required<TableBlock>();
  searchable = input(false);
  filterKey = input<string | null>(null);
  filterLabel = input('Filtro');
  pageSize = input(0);

  query = signal('');
  filter = signal('');
  sortKey = signal<string | null>(null);
  sortDir = signal<1 | -1>(1);
  page = signal(0);

  options = computed(() => {
    const k = this.filterKey();
    return k ? [...new Set(this.block().rows.map((r) => r[k]).filter((v) => v != null))].sort() as string[] : [];
  });

  filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const fk = this.filterKey(), fv = this.filter();
    let rows = this.block().rows;
    if (fk && fv) rows = rows.filter((r) => r[fk] === fv);
    if (q) rows = rows.filter((r) => Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q)));
    const key = this.sortKey();
    if (key) {
      const dir = this.sortDir();
      rows = [...rows].sort((a, b) => {
        const x = a[key], y = b[key];
        if (x == null) return 1;
        if (y == null) return -1;
        return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es')) * dir;
      });
    }
    return rows;
  });

  pages = computed(() => Math.max(1, Math.ceil(this.filtered().length / (this.pageSize() || 1))));
  visible = computed(() => {
    const size = this.pageSize();
    return size > 0 ? this.filtered().slice(this.page() * size, (this.page() + 1) * size) : this.filtered();
  });

  sortBy(key: string) {
    if (this.sortKey() === key) this.sortDir.set(this.sortDir() === 1 ? -1 : 1);
    else { this.sortKey.set(key); this.sortDir.set(1); }
  }
  ariaSort(key: string) { return this.sortKey() === key ? (this.sortDir() === 1 ? 'ascending' : 'descending') : null; }
  isNum(c: Column) { return ['int', 'num', 'money', 'pct'].includes(c.kind ?? ''); }

  tone(v: string): string {
    if (['Agotado', 'Crítico'].includes(v)) return 'danger';
    if (['Bajo', 'Alto'].includes(v)) return 'warn';
    if (['OK', 'Compra'].includes(v)) return 'good';
    if (v === 'Venta') return 'info';
    return 'neutral';
  }

  fmt(c: Column, v: any): string {
    if (v === null || v === undefined || v === '') return '—';
    switch (c.kind) {
      case 'int': return Number(v).toLocaleString('es-ES', { maximumFractionDigits: 0 });
      case 'num': return Number(v).toLocaleString('es-ES', { maximumFractionDigits: 2 });
      case 'money': return Number(v).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
      case 'pct': return `${Number(v).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`;
      case 'date': { const [y, m, d] = String(v).split('-'); return `${d}/${m}/${y}`; }
      default: return String(v);
    }
  }

  exportCsv() {
    const cols = this.block().columns;
    const esc = (s: any) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const lines = [cols.map((c) => esc(c.label)).join(';'), ...this.filtered().map((r) => cols.map((c) => esc(r[c.key])).join(';'))];
    const url = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `${this.block().title || 'datos'}.csv`; a.click();
    URL.revokeObjectURL(url);
  }
}

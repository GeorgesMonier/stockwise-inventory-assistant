import { Component, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/services/api.service';
import { Health } from '../../../core/models';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  template: `
    <div class="page">
      <div class="page-head"><h1>Configuración</h1><p>Estado de los componentes y datos de ejemplo.</p></div>
      <div class="card">
        <h2>Estado del sistema</h2>
        @if (health(); as h) {
          <ul>
            <li><span class="dot" [class.ok]="h.spark"></span> PySpark / Spark SQL <em>{{ h.spark ? 'operativo' : 'sin respuesta' }}</em></li>
            <li><span class="dot" [class.ok]="h.chroma"></span> ChromaDB (búsqueda vectorial) <em>{{ h.chroma ? 'conectado' : 'iniciando o no disponible' }}</em></li>
            <li><span class="dot" [class.ok]="h.llm"></span> Modelo {{ h.model }} (Ollama) <em>{{ h.llm ? 'listo' : 'descargando o no disponible' }}</em></li>
          </ul>
          @if (!h.llm) { <p class="note">Sin el modelo, el chat funciona con enrutado por palabras clave y respuestas resumidas.</p> }
        } @else if (failed()) { <p class="note">No hay conexión con la API.</p> }
        @else { <p class="note">Comprobando…</p> }
        <button class="btn" (click)="refresh()">Volver a comprobar</button>
      </div>
      <div class="card">
        <h2>Datos de ejemplo</h2>
        <p class="note">Genera de nuevo el inventario y los movimientos de demostración. Para usar datos propios, sustituye
          <code>products.csv</code> y <code>movements.csv</code> en el volumen <code>/data</code> del backend.</p>
        <button class="btn primary" [disabled]="busy()" (click)="reseed()">{{ busy() ? 'Generando…' : 'Regenerar datos de ejemplo' }}</button>
        @if (result()) { <p class="note ok-text">{{ result() }}</p> }
      </div>
    </div>
  `,
  styles: [`
    .card { margin-bottom: 16px; max-width: 760px; }
    h2 { font-size: 17px; margin-bottom: 10px; }
    ul { list-style: none; padding: 0; margin: 0 0 12px; display: flex; flex-direction: column; gap: 8px; }
    li { display: flex; align-items: center; gap: 10px; }
    li em { color: var(--muted); font-style: normal; margin-left: auto; font-size: 13.5px; }
    .dot { width: 10px; height: 10px; border-radius: 50%; background: #e0a43a; flex: none; }
    .dot.ok { background: var(--good); }
    .note { color: var(--muted); margin: 0 0 12px; }
    .ok-text { color: var(--good); margin: 12px 0 0; }
    code { background: var(--ice); padding: 1px 6px; border-radius: 6px; }
  `],
})
export class SettingsPage {
  private api = inject(ApiService);
  health = signal<Health | null>(null);
  failed = signal(false);
  busy = signal(false);
  result = signal('');

  constructor() { this.refresh(); }

  refresh() {
    this.failed.set(false);
    this.api.health().subscribe({ next: (h) => this.health.set(h), error: () => this.failed.set(true) });
  }
  reseed() {
    this.busy.set(true); this.result.set('');
    this.api.reseed().subscribe({
      next: (r) => { this.busy.set(false); this.result.set(`Listo: ${r.products} productos y ${r.movements} movimientos.`); },
      error: () => { this.busy.set(false); this.result.set('No se pudieron regenerar los datos.'); },
    });
  }
}

import { AfterViewInit, Component, ElementRef, Input, OnChanges, OnDestroy, ViewChild } from '@angular/core';
import { Chart, registerables } from 'chart.js';
import { ChartBlock } from '../../core/models';

Chart.register(...registerables);
const PALETTE = ['#2563ff', '#0b1f4d', '#38bdf8', '#7c9cff', '#1e40af', '#93c5fd', '#64748b', '#0ea5e9'];

@Component({
  selector: 'app-chart',
  standalone: true,
  template: `<div class="wrap" [class.round]="block.chart === 'doughnut'"><canvas #canvas></canvas></div>`,
  styles: [`
    .wrap { position: relative; height: 280px; width: 100%; }
    .wrap.round { height: 300px; }
  `],
})
export class ChartComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) block!: ChartBlock;
  @ViewChild('canvas') canvas!: ElementRef<HTMLCanvasElement>;
  private chart?: Chart;

  ngAfterViewInit() { this.render(); }
  ngOnChanges() { if (this.canvas) this.render(); }
  ngOnDestroy() { this.chart?.destroy(); }

  private render() {
    this.chart?.destroy();
    const b = this.block;
    const ctx = this.canvas.nativeElement.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 280);
    grad.addColorStop(0, 'rgba(37,99,255,.28)');
    grad.addColorStop(1, 'rgba(37,99,255,0)');
    const dual = b.datasets.some((d) => d.axis === 'right');

    const datasets = b.datasets.map((d, i) => {
      const type = d.type ?? (b.chart === 'doughnut' ? undefined : b.chart);
      if (b.chart === 'doughnut') {
        return { label: d.label, data: d.data, backgroundColor: PALETTE, borderColor: '#fff', borderWidth: 2 };
      }
      const color = PALETTE[i % PALETTE.length];
      const isLine = type === 'line';
      return {
        type, label: d.label, data: d.data, yAxisID: d.axis === 'right' ? 'y1' : 'y',
        borderColor: isLine ? (i === 0 ? '#2563ff' : '#0b1f4d') : color,
        backgroundColor: isLine ? (i === 0 ? grad : 'transparent') : color,
        fill: isLine && i === 0, tension: .35, borderWidth: isLine ? 2.5 : 0,
        borderRadius: isLine ? 0 : 6, pointRadius: isLine ? 3 : 0, pointBackgroundColor: '#fff', pointBorderWidth: 2,
        order: isLine ? 0 : 1,
      };
    });

    const grid = { color: '#eef2f8' };
    const scales: any = b.chart === 'doughnut' ? {} : {
      x: { grid: { display: false }, ticks: { color: '#64748b' } },
      y: { grid, beginAtZero: b.chart === 'bar', ticks: { color: '#64748b' } },
    };
    if (dual) scales.y1 = { position: 'right', grid: { display: false }, beginAtZero: true, ticks: { color: '#64748b' } };

    this.chart = new Chart(this.canvas.nativeElement, {
      type: (b.chart === 'doughnut' ? 'doughnut' : b.chart) as any,
      data: { labels: b.labels, datasets: datasets as any },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        cutout: b.chart === 'doughnut' ? '62%' : undefined,
        plugins: {
          legend: { display: b.chart === 'doughnut' || b.datasets.length > 1, position: b.chart === 'doughnut' ? 'right' : 'bottom',
                    labels: { usePointStyle: true, boxWidth: 8, color: '#14213d' } },
          tooltip: { backgroundColor: '#0b1f4d', padding: 10, cornerRadius: 8 },
        },
        scales,
      } as any,
    });
  }
}

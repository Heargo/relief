import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { ThemeBusiness } from '../../../../core/business/theme.business';
import { MapBusiness } from '../../business/map.business';
import {
  minimapBlocks,
  minimapDots,
  minimapFrame,
  minimapPointToCenter,
  minimapSize,
  minimapTransform,
} from '../../helpers/minimap.logic';

/** Largest size, in CSS pixels, of the minimap. */
const BOX = { width: 200, height: 140 };
/** Radius, in CSS pixels, of the dot of a changed node. */
const DOT_RADIUS = 2;
/** Opacity of the flat blocks of the modules and of the systems. */
const MODULE_ALPHA = 0.7;
const SYSTEM_ALPHA = 0.35;

/**
 * The minimap: one `<canvas>`, drawn again when the layout, the marks or the theme change; the
 * frame of the view is a small element that follows the camera, so a pan never redraws the canvas.
 */
@Component({
  selector: 'app-minimap',
  imports: [TranslatePipe],
  templateUrl: './minimap.component.html',
  styleUrl: './minimap.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class MinimapComponent {
  /** Nodes reached by the impact; null while the layer is off. */
  readonly reached = input<ReadonlySet<string> | null>(null);

  protected readonly map = inject(MapBusiness);
  private readonly theme = inject(ThemeBusiness);
  private readonly surface = viewChild<ElementRef<HTMLCanvasElement>>('surface');
  private dragging = false;
  private drawFrame = 0;

  protected readonly size = computed(() => minimapSize(this.map.layout().bounds, BOX));
  private readonly transform = computed(() =>
    minimapTransform(this.map.layout().bounds, this.size()),
  );
  /** The frame of the view: follows the camera. */
  protected readonly frame = computed(() =>
    minimapFrame(this.map.camera(), this.map.viewport(), this.transform()),
  );

  constructor() {
    effect(() => {
      const el = this.surface()?.nativeElement;
      const layout = this.map.layout();
      const size = this.size();
      const t = this.transform();
      const statuses = this.map.changedStatuses();
      const reached = this.reached();
      // The palette is read again when the theme changes.
      this.theme.dark();
      if (!el || size.width === 0) return;
      // The layout moves frame by frame while it is animated: at most one redraw per frame.
      cancelAnimationFrame(this.drawFrame);
      this.drawFrame = requestAnimationFrame(() =>
        this.draw(el, size, t, layout, statuses, reached),
      );
    });
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.drawFrame));
  }

  private draw(
    el: HTMLCanvasElement,
    size: { width: number; height: number },
    t: ReturnType<typeof minimapTransform>,
    layout: ReturnType<MapBusiness['layout']>,
    statuses: ReadonlyMap<string, string>,
    reached: ReadonlySet<string> | null,
  ): void {
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(size.width * dpr);
    const h = Math.round(size.height * dpr);
    if (el.width !== w || el.height !== h) {
      el.width = w;
      el.height = h;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(document.documentElement);
    const color = (name: string) => css.getPropertyValue(name).trim();
    ctx.clearRect(0, 0, size.width, size.height);
    for (const block of minimapBlocks(layout, t)) {
      ctx.globalAlpha = block.kind === 'module' ? MODULE_ALPHA : SYSTEM_ALPHA;
      ctx.fillStyle = color(block.kind === 'module' ? '--relief-faint' : '--relief-line-2');
      ctx.fillRect(block.x, block.y, block.w, block.h);
    }
    ctx.globalAlpha = 1;
    const colors = {
      added: color('--relief-add'),
      removed: color('--relief-del'),
      modified: color('--relief-mod'),
      impact: color('--relief-impact'),
    };
    const marks = { statuses, colors, ...(reached ? { reached } : {}) };
    for (const dot of minimapDots(layout, marks, t)) {
      ctx.fillStyle = dot.color;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, DOT_RADIUS, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  protected onDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    // The map under it must not start a pan.
    event.stopPropagation();
    this.dragging = true;
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
    this.moveTo(event);
  }

  protected onMove(event: PointerEvent): void {
    if (this.dragging) this.moveTo(event);
  }

  protected onUp(): void {
    this.dragging = false;
  }

  /** The wheel over the minimap does not zoom the map under it. */
  protected onWheel(event: WheelEvent): void {
    event.stopPropagation();
    event.preventDefault();
  }

  private moveTo(event: PointerEvent): void {
    const el = this.surface()?.nativeElement;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    this.map.centerOn(minimapPointToCenter(point, this.map.layout().bounds, this.transform()));
  }
}

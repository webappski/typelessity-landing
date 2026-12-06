import { Directive, ElementRef, Renderer2, effect, inject, input } from '@angular/core';

/** What the frame of the still shows at each width of the window (the column of the page): the whole window, the window less the margins, the 1040 px column. */
export const STILL_SIZES = '(max-width: 540px) 100vw, (max-width: 1120px) calc(100vw - 80px), 1040px';

/**
 * The sources of the still of a video (`src`, `srcset`, `sizes`), written only when the element does not carry them yet (TYL-RED-FIX 1.6).
 *
 * Why not `[src]`, `[srcset]` and a static `sizes` in the template: when the page is hydrated Angular writes every attribute of an element it finds, the same value included, and each write of
 * `src`, `srcset` or `sizes` makes the browser select the source of the image again. While the first fetch is still on its way (on 1440 the still is within the lazy-load distance of the first screen,
 * so the browser starts it at once), the browser asks for the same file a second time, a few milliseconds after the first. The page asked for its still twice before any press (e2e/browser/home-video.pw.ts
 * S1; fix/logs/diag-1.6-* of the round). The server, which makes the element, writes the three attributes; the browser that hydrates it finds them equal and writes nothing; an element made in the
 * browser (a step from another page) gets them written.
 */
@Directive({
  selector: 'img[tyStillSource]',
  standalone: true,
})
export class StillSourceDirective {
  private readonly img = inject<ElementRef<HTMLImageElement>>(ElementRef).nativeElement;
  private readonly renderer = inject(Renderer2);

  /** The two files of the still: 720 and 1280 px wide. */
  readonly tyStillSource = input.required<{ readonly w720: string; readonly w1280: string }>();

  constructor() {
    effect(() => {
      const still = this.tyStillSource();
      this.write('sizes', STILL_SIZES);
      this.write('srcset', `${still.w720} 720w, ${still.w1280} 1280w`);
      this.write('src', still.w720);
    });
  }

  private write(name: 'src' | 'srcset' | 'sizes', value: string): void {
    if (this.img.getAttribute(name) !== value) this.renderer.setAttribute(this.img, name, value);
  }
}

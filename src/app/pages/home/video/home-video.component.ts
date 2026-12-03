import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, inject, input, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { HOME } from '../home.content';
import { HOME_VIDEO } from '../home-video';

// TYL-VIDEO-COMPARE: the still of the video and, after a press, the YouTube player in its place. Nothing is asked of YouTube or Google
// before the press: /privacy says so, and e2e/browser/home-video.pw.ts holds it.
@Component({
  selector: 'app-home-video',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './home-video.component.html',
  styleUrl: './home-video.component.scss',
})
export class HomeVideoComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /** The home page links to the article about the video; the article itself does not link to itself. */
  readonly linkArticle = input(false);

  protected readonly c = HOME.video;
  protected readonly video = HOME_VIDEO;
  protected readonly frame = inject(DomSanitizer).bypassSecurityTrustResourceUrl(`${HOME_VIDEO.embedUrl}?autoplay=1&rel=0`);
  protected readonly playing = signal(false);

  /** One press: the player takes the place of the still and gets the focus. A modifier key or another button keeps the way of the browser
   *  (the same condition stands in the `onclick` of the link, which cancels the way of a plain press). */
  protected play(event: MouseEvent): void {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    this.playing.set(true);
    afterNextRender(() => this.host.nativeElement.querySelector('iframe')?.focus(), { injector: this.injector });
  }
}

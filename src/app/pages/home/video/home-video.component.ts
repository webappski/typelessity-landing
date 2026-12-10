import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, input, linkedSignal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { HOME } from '../home.content';
import { HOME_VIDEO } from '../home-video';
import { VIDEOS, type SiteVideo } from '../../blog/videos';
import { StillSourceDirective } from './still-source.directive';
import { NameMarkPipe } from '../../../shared/name-mark.pipe';

// TYL-VIDEO-COMPARE: the still of the video and, after a press, the YouTube player in its place. Nothing is asked of YouTube or Google
// before the press: /privacy says so, and e2e/browser/home-video.pw.ts holds it.
@Component({
  selector: 'app-home-video',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, StillSourceDirective, NameMarkPipe],
  templateUrl: './home-video.component.html',
  styleUrl: './home-video.component.scss',
})
export class HomeVideoComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly sanitizer = inject(DomSanitizer);

  /** The home page links to the article about the video; the article itself does not link to itself. */
  readonly linkArticle = input(false);

  /** The record of videos.ts to show; the home page shows the comparison video. */
  readonly video = input<SiteVideo>(VIDEOS[HOME_VIDEO.id]);
  /** The still of an article stands in the first screen and loads at once; on the home page it is below it and waits. */
  readonly eager = input(false);

  protected readonly c = HOME.video;
  protected readonly frame = computed(() => this.sanitizer.bypassSecurityTrustResourceUrl(`${this.video().embedUrl}?autoplay=1&rel=0`));
  /** A press shows the player of the video it was made on: a step to an article of another video (the component stays, the input changes) shows that video's still again. */
  protected readonly playing = linkedSignal<SiteVideo, boolean>({ source: this.video, computation: () => false });

  /** One press: the player takes the place of the still and gets the focus. A modifier key or another button keeps the way of the browser
   *  (the same condition stands in the `onclick` of the link, which cancels the way of a plain press). */
  protected play(event: MouseEvent): void {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    this.playing.set(true);
    afterNextRender(() => this.host.nativeElement.querySelector('iframe')?.focus(), { injector: this.injector });
  }
}

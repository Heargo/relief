import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  HostListener,
  inject,
  computed,
  viewChild,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { InputText } from '@openng/optimus-ui/inputtext';

import { LanguageBusiness } from '../../../../core/business/language.business';
import { RangePickerBusiness, type RangeSide } from '../../business/range-picker.business';
import { WORKTREE_RANGE } from '../../helpers/diff-layer.logic';
import { RANGE_TABS, shortRef } from '../../helpers/range.logic';

/** The comparison control of the PR card (mockup `cmp`): source, arrow, destination, swap, and the menu of a side. */
@Component({
  selector: 'app-range-picker',
  imports: [TranslatePipe, InputText],
  templateUrl: './range-picker.component.html',
  styleUrl: './range-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RangePickerComponent {
  protected readonly picker = inject(RangePickerBusiness);
  private readonly language = inject(LanguageBusiness);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly filter = viewChild<ElementRef<HTMLInputElement>>('filter');

  protected readonly worktree = WORKTREE_RANGE;
  protected readonly tabs = RANGE_TABS;
  protected readonly short = shortRef;
  protected readonly tooltip = computed(() => {
    const { head, base } = this.picker.parts();
    return `${this.language.t('review.rangePicker.source')} : ${head}\n${this.language.t('review.rangePicker.destination')} : ${base}`;
  });

  constructor() {
    effect(() => this.filter()?.nativeElement.focus());
  }

  protected showReading(): void {
    this.picker.showReading();
  }

  protected flash(): void {
    this.picker.flash();
  }

  protected toggle(side: RangeSide): void {
    this.picker.openSide(side);
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    const target = event.target instanceof Node ? event.target : null;
    if (target && !this.host.nativeElement.contains(target)) {
      this.picker.hideReading();
      if (this.picker.open()) this.picker.close();
    }
  }

  protected onKey(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowDown':
        this.picker.move(1);
        break;
      case 'ArrowUp':
        this.picker.move(-1);
        break;
      case 'Enter':
        this.picker.pickActive();
        break;
      case 'Tab':
        this.picker.nextTab();
        break;
      default:
        return;
    }
    event.preventDefault();
  }
}

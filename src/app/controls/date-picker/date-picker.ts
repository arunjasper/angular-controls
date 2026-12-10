import { Combobox, ComboboxPopup, ComboboxWidget } from '@angular/aria/combobox';
import { Grid, GridCell, GridRow } from '@angular/aria/grid';
import { OverlayModule } from '@angular/cdk/overlay';
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { FormValueControl, ValidationError } from '@angular/forms/signals';

export interface CalendarDay {
  date: Date;
  isoKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  disabled: boolean;
  ariaLabel: string;
}

function isValidDate(value: Date | null | undefined): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

function toStartOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function isSameDay(a: Date | null | undefined, b: Date | null | undefined): boolean {
  if (!isValidDate(a) || !isValidDate(b)) {
    return false;
  }
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function toIsoDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateInput(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const yyyy = String(date.getFullYear()).padStart(4, '0');
  return `${mm}/${dd}/${yyyy}`;
}

function parseDateInput(raw: string): Date | null {
  const trimmed = raw.trim();
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (!match) {
    return null;
  }
  const month = Number(match[1]);
  const day = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const candidate = new Date(year, month - 1, day);
  candidate.setFullYear(year);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null;
  }
  return candidate;
}

let nextId = 0;

@Component({
  selector: 'ng-date-picker',
  templateUrl: './date-picker.html',
  styleUrl: './date-picker.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Combobox, ComboboxPopup, ComboboxWidget, Grid, GridRow, GridCell, OverlayModule],
  host: {
    '[hidden]': 'hidden()',
  },
})
export class DatePicker implements FormValueControl<Date | null> {
  private readonly destroyRef = inject(DestroyRef);
  private blurTimeout: ReturnType<typeof setTimeout> | undefined;
  private focusTimeout: ReturnType<typeof setTimeout> | undefined;

  protected readonly headingId = `ui-date-picker-heading-${nextId++}`;

  readonly combobox = viewChild(Combobox);
  readonly popup = viewChild(ComboboxPopup);
  readonly grid = viewChild(Grid);
  readonly gridCells = viewChildren(GridCell);
  readonly dateInput = viewChild<ElementRef<HTMLInputElement>>('dateInput');

  /** Placeholder text shown when no date is selected. */
  readonly placeholder = input<string>('mm/dd/yyyy');

  /** Whether a clear button is shown when a date is selected. */
  readonly clearable = input(true, { transform: booleanAttribute });

  /** First day of the week (0 = Sunday .. 6 = Saturday). */
  readonly firstDayOfWeek = input<0 | 1 | 2 | 3 | 4 | 5 | 6>(0);

  /** Locale used for formatting dates, month headings, and weekdays. */
  readonly locale = input<string>('en-US');

  // FormValueControl<Date | null> contract
  readonly value = model<Date | null>(null);
  readonly disabled = input<boolean>(false);
  readonly readonly = input<boolean>(false);
  readonly required = input<boolean>(false);
  readonly invalid = input<boolean>(false);
  readonly touched = input<boolean>(false);
  readonly dirty = input<boolean>(false);
  readonly hidden = input<boolean>(false);
  readonly name = input<string>('');
  readonly min = input<Date | undefined>(undefined);
  readonly max = input<Date | undefined>(undefined);
  readonly errors = input<readonly ValidationError.WithOptionalFieldTree[]>([]);
  readonly touch = output<void>();

  /** Whether the calendar popup is expanded. */
  readonly popupExpanded = signal(false);

  /** Currently displayed month/year (always normalized to the 1st of the month). */
  readonly viewDate = signal<Date>(this.initialViewMonth());

  /** Formatted date string in mm/dd/yyyy (empty when no valid date is selected). */
  protected readonly displayValue = computed<string>(() => {
    const val = this.value();
    return isValidDate(val) ? formatDateInput(val) : '';
  });

  /** Text currently displayed in the editable input element. */
  protected readonly inputText = signal<string>(this.displayValue());

  /** Whether a valid date is currently selected. */
  protected readonly hasValue = computed<boolean>(() => isValidDate(this.value()));

  /** Invalid visual state shown once the field has been touched. */
  protected readonly showInvalid = computed<boolean>(
    () => this.touched() && (this.invalid() || this.errors().length > 0),
  );

  /** Month and year label for the calendar header. */
  protected readonly monthYearLabel = computed<string>(() =>
    new Intl.DateTimeFormat(this.locale(), {
      month: 'long',
      year: 'numeric',
    }).format(this.viewDate()),
  );

  /** Localized short weekday headers ordered by firstDayOfWeek. */
  protected readonly weekdays = computed<readonly { short: string; long: string }[]>(() => {
    const start = this.firstDayOfWeek();
    const shortFmt = new Intl.DateTimeFormat(this.locale(), { weekday: 'short' });
    const longFmt = new Intl.DateTimeFormat(this.locale(), { weekday: 'long' });
    // 2024-01-07 is a known Sunday
    return Array.from({ length: 7 }, (_, offset) => {
      const ref = new Date(2024, 0, 7 + ((start + offset) % 7));
      return {
        short: shortFmt.format(ref),
        long: longFmt.format(ref),
      };
    });
  });

  /** 6-week calendar matrix for the current viewDate. */
  protected readonly weeks = computed<readonly (readonly CalendarDay[])[]>(() => {
    const view = this.viewDate();
    const year = view.getFullYear();
    const month = view.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const firstDow = this.firstDayOfWeek();
    const leadingDays = (firstOfMonth.getDay() - firstDow + 7) % 7;

    const today = toStartOfDay(new Date());
    const selected = this.value();
    const minDate = this.min();
    const maxDate = this.max();
    const controlDisabled = this.disabled();
    const labelFmt = new Intl.DateTimeFormat(this.locale(), {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const days: CalendarDay[] = [];
    for (let i = 0; i < 42; i++) {
      const date = new Date(year, month, 1 - leadingDays + i);
      days.push({
        date,
        isoKey: toIsoDateKey(date),
        dayNumber: date.getDate(),
        inCurrentMonth: date.getMonth() === month,
        isToday: isSameDay(date, today),
        isSelected: isSameDay(date, selected),
        disabled: controlDisabled || this.isOutOfRange(date, minDate, maxDate),
        ariaLabel: labelFmt.format(date),
      });
    }

    const matrix: CalendarDay[][] = [];
    for (let row = 0; row < 6; row++) {
      matrix.push(days.slice(row * 7, row * 7 + 7));
    }
    return matrix;
  });

  constructor() {
    // Sync editable input text when value changes externally (or via calendar selection).
    effect(() => {
      const val = this.value();
      const formatted = isValidDate(val) ? formatDateInput(val) : '';
      untracked(() => {
        const currentRaw = this.inputText();
        const parsedCurrent = parseDateInput(currentRaw);
        if (val === null) {
          if (currentRaw !== '') {
            this.inputText.set('');
          }
        } else if (!isSameDay(parsedCurrent, val)) {
          this.inputText.set(formatted);
        }
      });
    });

    // Sync displayed month when popup opens or value changes externally while closed.
    effect(() => {
      const expanded = this.popupExpanded();
      const val = this.value();
      if (expanded) {
        const target = isValidDate(val) ? val : new Date();
        untracked(() => {
          this.viewDate.set(new Date(target.getFullYear(), target.getMonth(), 1));
        });
        this.scheduleFocusActiveCell();
      } else if (isValidDate(val)) {
        untracked(() => {
          this.viewDate.set(new Date(val.getFullYear(), val.getMonth(), 1));
        });
      }
    });

    this.destroyRef.onDestroy(() => {
      clearTimeout(this.blurTimeout);
      clearTimeout(this.focusTimeout);
    });
  }

  /** Focuses the editable date input (falling back to the combobox element). */
  focus(options?: FocusOptions): void {
    const inputEl = this.dateInput()?.nativeElement;
    if (inputEl && !this.disabled()) {
      inputEl.focus(options);
      return;
    }
    this.combobox()?.element.focus(options);
  }

  /** Resets transient popup state. */
  reset(): void {
    this.popupExpanded.set(false);
  }

  protected previousMonth(): void {
    if (this.disabled() || this.readonly()) {
      return;
    }
    const current = this.viewDate();
    this.viewDate.set(new Date(current.getFullYear(), current.getMonth() - 1, 1));
  }

  protected nextMonth(): void {
    if (this.disabled() || this.readonly()) {
      return;
    }
    const current = this.viewDate();
    this.viewDate.set(new Date(current.getFullYear(), current.getMonth() + 1, 1));
  }

  protected selectToday(): void {
    if (this.disabled() || this.readonly()) {
      return;
    }
    const today = toStartOfDay(new Date());
    if (this.isOutOfRange(today, this.min(), this.max())) {
      return;
    }
    this.value.set(today);
    this.viewDate.set(new Date(today.getFullYear(), today.getMonth(), 1));
    this.popupExpanded.set(false);
    this.focus();
  }

  protected clearValue(event: MouseEvent): void {
    event.stopPropagation();
    if (this.disabled() || this.readonly()) {
      return;
    }
    this.value.set(null);
    this.inputText.set('');
  }

  protected onInputChange(event: Event): void {
    if (this.disabled() || this.readonly()) {
      return;
    }
    const raw = (event.target as HTMLInputElement).value;
    this.inputText.set(raw);

    if (raw.trim() === '') {
      this.value.set(null);
      return;
    }

    const parsed = parseDateInput(raw);
    if (parsed && !this.isOutOfRange(parsed, this.min(), this.max())) {
      this.value.set(parsed);
      this.viewDate.set(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    }
  }

  protected onInputKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (this.popupExpanded()) {
        event.stopPropagation();
        this.popupExpanded.set(false);
      }
      return;
    }
    if (event.key === 'ArrowDown' && !this.popupExpanded()) {
      return;
    }
    if (event.key === 'Enter') {
      event.stopPropagation();
      this.commitInputText();
      return;
    }
    if (event.key !== 'Tab') {
      event.stopPropagation();
    }
  }

  protected onInputBlur(): void {
    this.commitInputText();
  }

  private commitInputText(): void {
    const raw = this.inputText().trim();
    if (raw === '') {
      if (!this.disabled() && !this.readonly()) {
        this.value.set(null);
      }
      this.inputText.set('');
      return;
    }

    const parsed = parseDateInput(raw);
    if (parsed && !this.isOutOfRange(parsed, this.min(), this.max())) {
      if (!this.disabled() && !this.readonly()) {
        this.value.set(parsed);
        this.viewDate.set(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
      }
      this.inputText.set(formatDateInput(parsed));
      return;
    }

    this.inputText.set(this.displayValue());
  }

  protected onCellSelectedChange(day: CalendarDay, selected: boolean): void {
    if (this.disabled() || this.readonly() || day.disabled || !selected) {
      return;
    }
    this.value.set(day.date);
    this.popupExpanded.set(false);
    this.focus();
  }

  protected onDayConfirm(day: CalendarDay, cell: GridCell): void {
    if (!this.popupExpanded() || this.disabled() || this.readonly() || day.disabled) {
      return;
    }
    if (isSameDay(this.value(), day.date)) {
      cell.selected.set(true);
      this.popupExpanded.set(false);
      this.focus();
    }
  }

  protected onGridPageUp(event: Event): void {
    event.preventDefault();
    this.previousMonth();
  }

  protected onGridPageDown(event: Event): void {
    event.preventDefault();
    this.nextMonth();
  }

  protected onPopupEscape(event: Event): void {
    event.stopPropagation();
    this.popupExpanded.set(false);
    this.focus();
  }

  protected onControlFocusout(): void {
    clearTimeout(this.blurTimeout);
    this.blurTimeout = setTimeout(() => {
      const comboboxFocused = !!this.combobox()?._pattern.isFocused();
      const popupFocused = !!this.popup()?._pattern.isFocused();
      if (!comboboxFocused && !popupFocused) {
        this.touch.emit();
      }
    });
  }

  private scheduleFocusActiveCell(): void {
    clearTimeout(this.focusTimeout);
    this.focusTimeout = setTimeout(() => {
      if (!this.popupExpanded()) {
        return;
      }
      const cells = this.gridCells();
      if (cells.length === 0) {
        return;
      }
      const allDays = this.weeks().flat();
      const targetIndex = this.findPreferredFocusIndex(allDays);
      const targetCell = cells[targetIndex] ?? cells.find((c) => !c.disabled());
      targetCell?.element.focus();
    });
  }

  private findPreferredFocusIndex(days: readonly CalendarDay[]): number {
    const selectedIdx = days.findIndex((d) => d.isSelected && !d.disabled);
    if (selectedIdx !== -1) {
      return selectedIdx;
    }
    const todayIdx = days.findIndex((d) => d.inCurrentMonth && d.isToday && !d.disabled);
    if (todayIdx !== -1) {
      return todayIdx;
    }
    const firstMonthIdx = days.findIndex((d) => d.inCurrentMonth && !d.disabled);
    if (firstMonthIdx !== -1) {
      return firstMonthIdx;
    }
    return days.findIndex((d) => !d.disabled);
  }

  private isOutOfRange(date: Date, min?: Date, max?: Date): boolean {
    const dayTime = toStartOfDay(date).getTime();
    if (isValidDate(min) && dayTime < toStartOfDay(min).getTime()) {
      return true;
    }
    if (isValidDate(max) && dayTime > toStartOfDay(max).getTime()) {
      return true;
    }
    return false;
  }

  private initialViewMonth(): Date {
    const val = this.value();
    const base = isValidDate(val) ? val : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  }
}

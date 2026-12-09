import { Combobox, ComboboxPopup, ComboboxWidget } from '@angular/aria/combobox';
import { Listbox, Option } from '@angular/aria/listbox';
import { OverlayModule } from '@angular/cdk/overlay';
import {
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormValueControl, ValidationError } from '@angular/forms/signals';

export interface SelectOption<T = string> {
  value: T;
  label?: string;
  icon?: string;
  disabled?: boolean;
}

export interface SelectChip<T = string> {
  value: T;
  label: string;
  icon?: string;
  disabled: boolean;
}

@Component({
  selector: 'ng-select',
  templateUrl: './select.html',
  styleUrl: './select.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Combobox, ComboboxPopup, ComboboxWidget, Listbox, Option, OverlayModule],
  host: {
    '[hidden]': 'hidden()',
  },
})
export class Select<T = string> implements FormValueControl<T | T[] | null> {
  private readonly destroyRef = inject(DestroyRef);
  private blurTimeout: ReturnType<typeof setTimeout> | undefined;

  readonly combobox = viewChild(Combobox);
  readonly listbox = viewChild<Listbox<T>>(Listbox);
  readonly popup = viewChild(ComboboxPopup);

  /** Available options for selection. */
  readonly options = input<readonly SelectOption<T>[]>([]);

  /** Whether multiple options can be selected. */
  readonly multiple = input(false, { transform: booleanAttribute });

  /** Placeholder text shown when nothing is selected. */
  readonly placeholder = input<string>('Select an option');

  /** Message shown when no options are available. */
  readonly emptyText = input<string>('No options available');

  // FormValueControl<T | T[] | null> contract
  readonly value = model<T | T[] | null>(null);
  readonly disabled = input<boolean>(false);
  readonly readonly = input<boolean>(false);
  readonly required = input<boolean>(false);
  readonly invalid = input<boolean>(false);
  readonly touched = input<boolean>(false);
  readonly dirty = input<boolean>(false);
  readonly hidden = input<boolean>(false);
  readonly name = input<string>('');
  readonly errors = input<readonly ValidationError.WithOptionalFieldTree[]>([]);
  readonly touch = output<void>();

  /** Whether the popup listbox is expanded. */
  readonly popupExpanded = signal(false);

  /** Normalizes single or array model value into an array for ngListbox. */
  protected readonly selectedValues = computed<T[]>(() => {
    const val = this.value();
    if (val === null || val === undefined) {
      return [];
    }
    if (Array.isArray(val)) {
      return this.multiple() ? val : val.slice(0, 1);
    }
    return [val];
  });

  /** Leading icon of the first selected option, if any. */
  protected readonly displayIcon = computed<string>(() => {
    const firstVal = this.selectedValues()[0];
    if (firstVal === undefined) {
      return '';
    }
    return this.findOption(firstVal)?.icon ?? '';
  });

  /** Display text rendered inside the combobox trigger. */
  protected readonly displayValue = computed<string>(() => {
    const values = this.selectedValues();
    if (values.length === 0) {
      return this.placeholder();
    }
    const firstLabel = this.valueLabel(values[0]);
    if (!this.multiple() || values.length === 1) {
      return firstLabel;
    }
    return `${firstLabel} + ${values.length - 1} more`;
  });

  /** Selected items formatted as chips for multi-select mode. */
  protected readonly selectedChips = computed<readonly SelectChip<T>[]>(() =>
    this.selectedValues().map((val) => {
      const match = this.findOption(val);
      return {
        value: val,
        label: match ? this.optionLabel(match) : String(val),
        icon: match?.icon,
        disabled: match?.disabled ?? false,
      };
    }),
  );

  /** Invalid visual state shown once the field has been touched. */
  protected readonly showInvalid = computed<boolean>(
    () => this.touched() && (this.invalid() || this.errors().length > 0),
  );

  constructor() {
    afterRenderEffect(() => {
      if (this.popupExpanded() && typeof Element !== 'undefined' && typeof Element.prototype.scrollIntoView === 'function') {
        this.listbox()?.scrollActiveItemIntoView();
      }
    });

    this.destroyRef.onDestroy(() => {
      clearTimeout(this.blurTimeout);
    });
  }

  /** Focuses the combobox trigger element. */
  focus(options?: FocusOptions): void {
    this.combobox()?.element.focus(options);
  }

  /** Resets transient popup state. */
  reset(): void {
    this.popupExpanded.set(false);
  }

  protected optionLabel(opt: SelectOption<T>): string {
    return opt.label ?? String(opt.value);
  }

  protected removeChip(event: MouseEvent, val: T): void {
    event.stopPropagation();
    if (!this.multiple() || this.disabled() || this.readonly()) {
      return;
    }
    if (this.findOption(val)?.disabled) {
      return;
    }
    const next = this.selectedValues().filter((v) => !Object.is(v, val));
    this.value.set(next);
  }

  protected onValuesChange(newValues: T[]): void {
    if (this.disabled() || this.readonly()) {
      return;
    }
    if (this.multiple()) {
      this.value.set(newValues);
    } else {
      this.value.set(newValues.length > 0 ? newValues[0] : null);
    }
  }

  protected onListboxClick(event: MouseEvent): void {
    if (this.multiple() || this.disabled() || this.readonly()) {
      return;
    }
    const optionEl = (event.target as Element | null)?.closest('[ngOption]');
    if (!optionEl || optionEl.getAttribute('aria-disabled') === 'true') {
      return;
    }
    this.popupExpanded.set(false);
    this.combobox()?.element.focus();
  }

  protected onCommitKey(): void {
    if (this.multiple() || this.disabled() || this.readonly()) {
      return;
    }
    if (!this.listbox()?._pattern.listBehavior.isTyping()) {
      this.popupExpanded.set(false);
    }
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

  private findOption(val: T): SelectOption<T> | undefined {
    return this.options().find((opt) => Object.is(opt.value, val));
  }

  private valueLabel(val: T): string {
    const match = this.findOption(val);
    return match ? this.optionLabel(match) : String(val);
  }
}

/*import { Component, computed, input, model } from '@angular/core';
import { FormValueControl, ValidationError } from '@angular/forms/signals';
import {
    Combobox,
    ComboboxInput,
    ComboboxPopupContainer,
} from '@angular/aria/combobox';
import { Listbox, Option } from '@angular/aria/listbox';

export interface DropdownOption<T = string> {
    label: string;
    value: T;
    disabled?: boolean;
}

@Component({
    selector: 'app-custom-dropdown',
    imports: [Combobox, ComboboxInput, ComboboxPopupContainer, Listbox, Option],
    template: `
    <div ngCombobox class="dropdown w-100" [class.is-invalid]="showInvalid()">
      <!-- Trigger styled as a Bootstrap 5 form-select -->
      <button
        type="button"
        ngComboboxInput
        class="form-select text-start d-flex justify-content-between align-items-center"
        [class.is-invalid]="showInvalid()"
        [disabled]="disabled()"
        (blur)="touched.set(true)"
      >
        <span class="text-truncate">{{ displayLabel() }}</span>
      </button>

      <!-- Accessible Popup Listbox -->
      <ng-template ngComboboxPopupContainer>
        <div
          ngListbox
          [multi]="multiple()"
          [values]="selectedValues()"
          (valuesChange)="onValuesChange($event)"
          class="dropdown-menu show w-100 shadow-sm mt-1 py-1"
          style="max-height: 240px; overflow-y: auto;"
        >
          @for (opt of options(); track opt.value) {
            <div
              ngOption
              [value]="opt.value"
              [disabled]="opt.disabled ?? false"
              class="dropdown-item d-flex align-items-center gap-2"
              [class.active]="isSelected(opt.value)"
              [class.disabled]="opt.disabled"
            >
              @if (multiple()) {
                <input
                  type="checkbox"
                  class="form-check-input m-0 pe-none"
                  [checked]="isSelected(opt.value)"
                  tabindex="-1"
                />
              }
              <span>{{ opt.label }}</span>
            </div>
          } @empty {
            <div class="dropdown-item text-muted disabled">No options available</div>
          }
        </div>
      </ng-template>
    </div>
  `,
    styles: `
  
    [ngOption][data-active='true']:not(.active) {
      background-color: var(--bs-tertiary-bg);
      color: var(--bs-body-color);
    }
  `,
})
export class CustomDropdownComponent<T = string>
    implements FormValueControl<T | T[] | null> {
    // Component configuration inputs
    readonly options = input.required<DropdownOption<T>[]>();
    readonly placeholder = input<string>('Select an option...');
    readonly multiple = input<boolean>(false);

    // FormValueControl contract signals (automatically bound by [formField])
    readonly value = model<T | T[] | null>(null);
    readonly disabled = input<boolean>(false);
    readonly touched = model<boolean>(false);
    readonly errors = input<readonly ValidationError.WithOptionalFieldTree[]>([]);

    // Normalize single vs. multi value into an array for ngListbox
    protected readonly selectedValues = computed<T[]>(() => {
        const val = this.value();
        if (val === null || val === undefined) return [];
        return Array.isArray(val) ? val : [val];
    });

    // Compute button display text
    protected readonly displayLabel = computed<string>(() => {
        const selected = this.selectedValues();
        if (selected.length === 0) return this.placeholder();

        const labels = this.options()
            .filter((opt) => selected.includes(opt.value))
            .map((opt) => opt.label);

        return labels.length > 0 ? labels.join(', ') : this.placeholder();
    });

    // Bootstrap validation state
    protected readonly showInvalid = computed(
        () => this.touched() && this.errors().length > 0
    );

    protected isSelected(val: T): boolean {
        return this.selectedValues().includes(val);
    }

    protected onValuesChange(newValues: T[]): void {
        this.touched.set(true);
        if (this.multiple()) {
            this.value.set(newValues);
        } else {
            this.value.set(newValues.length > 0 ? newValues[0] : null);
        }
    }
} */


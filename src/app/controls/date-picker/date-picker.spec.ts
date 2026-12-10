import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  disabled,
  form,
  FormField,
  hidden,
  maxDate,
  minDate,
  readonly,
  required,
} from '@angular/forms/signals';
import { DatePicker } from './date-picker';

describe('DatePicker', () => {
  describe('standalone usage', () => {
    @Component({
      imports: [DatePicker],
      template: `
        <ng-date-picker
          [placeholder]="placeholder()"
          [min]="min()"
          [max]="max()"
          [(value)]="value"
        />
      `,
    })
    class HostComponent {
      readonly placeholder = signal('Pick a date');
      readonly min = signal<Date | undefined>(undefined);
      readonly max = signal<Date | undefined>(undefined);
      readonly value = signal<Date | null>(null);
    }

    let fixture: ComponentFixture<HostComponent>;
    let host: HostComponent;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [HostComponent],
      }).compileComponents();

      fixture = TestBed.createComponent(HostComponent);
      host = fixture.componentInstance;
      await fixture.whenStable();
    });

    function triggerEl(): HTMLElement {
      return fixture.nativeElement.querySelector('[ngCombobox]');
    }

    function inputEl(): HTMLInputElement {
      return fixture.nativeElement.querySelector('.date-input');
    }

    function dayCells(): HTMLElement[] {
      return Array.from(document.querySelectorAll('[ngGridCell]'));
    }

    function findCurrentMonthCell(dayNum: number): HTMLElement {
      const cell = dayCells().find(
        (el) =>
          !el.classList.contains('is-outside') &&
          el.querySelector('.day-number')?.textContent?.trim() === String(dayNum),
      );
      if (!cell) {
        throw new Error(`Day ${dayNum} not found in current month`);
      }
      return cell;
    }

    it('renders placeholder when value is null', () => {
      expect(inputEl().value).toBe('');
      expect(inputEl().placeholder).toBe('Pick a date');
      expect(triggerEl().getAttribute('aria-expanded')).toBe('false');
    });

    it('opens calendar grid, selects a date, formats mm/dd/yyyy, and closes popup', async () => {
      host.value.set(new Date(2026, 11, 9)); // Dec 9, 2026
      await fixture.whenStable();
      expect(inputEl().value).toBe('12/09/2026');

      triggerEl().click();
      await fixture.whenStable();

      expect(triggerEl().getAttribute('aria-expanded')).toBe('true');
      expect(document.querySelector('.month-year-label')?.textContent?.trim()).toBe(
        'December 2026',
      );
      expect(dayCells().length).toBe(42);

      findCurrentMonthCell(15).click();
      await fixture.whenStable();

      expect(host.value()?.getFullYear()).toBe(2026);
      expect(host.value()?.getMonth()).toBe(11);
      expect(host.value()?.getDate()).toBe(15);
      expect(triggerEl().getAttribute('aria-expanded')).toBe('false');
      expect(inputEl().value).toBe('12/15/2026');
    });

    it('allows modifying and clearing the date via the mm/dd/yyyy input', async () => {
      const input = inputEl();
      input.click();
      await fixture.whenStable();
      expect(triggerEl().getAttribute('aria-expanded')).toBe('false');

      // Type a valid mm/dd/yyyy date
      input.value = '10/15/1973';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await fixture.whenStable();

      expect(host.value()?.getFullYear()).toBe(1973);
      expect(host.value()?.getMonth()).toBe(9);
      expect(host.value()?.getDate()).toBe(15);

      // Type single-digit month/day and commit via Enter -> normalizes to mm/dd/yyyy
      input.value = '1/5/2026';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await fixture.whenStable();
      expect(host.value()?.getFullYear()).toBe(2026);
      expect(host.value()?.getMonth()).toBe(0);
      expect(host.value()?.getDate()).toBe(5);

      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await fixture.whenStable();
      expect(inputEl().value).toBe('01/05/2026');

      // Invalid calendar date reverts to last valid value on blur
      input.value = '02/30/2026';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await fixture.whenStable();
      expect(host.value()?.getMonth()).toBe(0);
      expect(host.value()?.getDate()).toBe(5);

      input.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
      await fixture.whenStable();
      expect(inputEl().value).toBe('01/05/2026');

      // Clearing input text sets value to null
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await fixture.whenStable();
      expect(host.value()).toBeNull();
    });

    it('rejects typed dates outside [min, max] range on input and reverts on blur', async () => {
      host.value.set(new Date(2026, 11, 15));
      host.min.set(new Date(2026, 11, 10));
      host.max.set(new Date(2026, 11, 20));
      await fixture.whenStable();

      const input = inputEl();
      input.value = '12/05/2026';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await fixture.whenStable();
      expect(host.value()?.getDate()).toBe(15);

      input.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
      await fixture.whenStable();
      expect(inputEl().value).toBe('12/15/2026');
    });

    it('keeps selected date and closes popup when re-clicking the already-selected day', async () => {
      host.value.set(new Date(2026, 11, 15));
      await fixture.whenStable();

      triggerEl().click();
      await fixture.whenStable();

      const selectedCell = findCurrentMonthCell(15);
      expect(selectedCell.getAttribute('aria-selected')).toBe('true');

      selectedCell.click();
      await fixture.whenStable();

      expect(host.value()?.getDate()).toBe(15);
      expect(triggerEl().getAttribute('aria-expanded')).toBe('false');
    });

    it('clears the selected date without opening the popup', async () => {
      host.value.set(new Date(2026, 11, 15));
      await fixture.whenStable();

      const clearBtn = triggerEl().querySelector('.clear-button') as HTMLButtonElement;
      expect(clearBtn).toBeTruthy();

      clearBtn.click();
      await fixture.whenStable();

      expect(host.value()).toBeNull();
      expect(triggerEl().getAttribute('aria-expanded')).toBe('false');
      expect(inputEl().value).toBe('');
      expect(inputEl().placeholder).toBe('Pick a date');
    });

    it('navigates between months using header buttons without closing popup', async () => {
      host.value.set(new Date(2026, 11, 10)); // December 2026
      await fixture.whenStable();

      triggerEl().click();
      await fixture.whenStable();

      const prevBtn = document.querySelector('button[aria-label="Previous month"]') as HTMLButtonElement;
      const nextBtn = document.querySelector('button[aria-label="Next month"]') as HTMLButtonElement;

      prevBtn.click();
      await fixture.whenStable();
      expect(document.querySelector('.month-year-label')?.textContent?.trim()).toBe(
        'November 2026',
      );
      expect(triggerEl().getAttribute('aria-expanded')).toBe('true');

      nextBtn.click();
      nextBtn.click();
      await fixture.whenStable();
      expect(document.querySelector('.month-year-label')?.textContent?.trim()).toBe(
        'January 2027',
      );
    });

    it('supports ngGrid keyboard navigation and Escape to close', async () => {
      host.value.set(new Date(2026, 11, 10));
      await fixture.whenStable();

      triggerEl().click();
      await fixture.whenStable();
      await new Promise((resolve) => setTimeout(resolve, 10));
      await fixture.whenStable();

      const grid = document.querySelector('[ngGrid]') as HTMLElement;
      expect(grid).toBeTruthy();

      // Move right 1 day (Dec 10 -> Dec 11) and select with Enter
      grid.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      await fixture.whenStable();
      grid.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await fixture.whenStable();

      expect(host.value()?.getDate()).toBe(11);
      expect(triggerEl().getAttribute('aria-expanded')).toBe('false');

      // Reopen and press Escape
      triggerEl().click();
      await fixture.whenStable();
      expect(triggerEl().getAttribute('aria-expanded')).toBe('true');

      const popup = document.querySelector('.calendar-popup') as HTMLElement;
      popup.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await fixture.whenStable();
      expect(triggerEl().getAttribute('aria-expanded')).toBe('false');
    });

    it('disables dates outside [min, max] range', async () => {
      host.value.set(new Date(2026, 11, 15));
      host.min.set(new Date(2026, 11, 10));
      host.max.set(new Date(2026, 11, 20));
      await fixture.whenStable();

      triggerEl().click();
      await fixture.whenStable();

      const outBefore = findCurrentMonthCell(5);
      const outAfter = findCurrentMonthCell(25);
      const inRange = findCurrentMonthCell(12);

      expect(outBefore.getAttribute('aria-disabled')).toBe('true');
      expect(outAfter.getAttribute('aria-disabled')).toBe('true');
      expect(inRange.getAttribute('aria-disabled')).toBe('false');

      outBefore.click();
      await fixture.whenStable();
      expect(host.value()?.getDate()).toBe(15);
      expect(triggerEl().getAttribute('aria-expanded')).toBe('true');

      inRange.click();
      await fixture.whenStable();
      expect(host.value()?.getDate()).toBe(12);
      expect(triggerEl().getAttribute('aria-expanded')).toBe('false');
    });

    it('selects today via the Today button', async () => {
      host.value.set(new Date(2020, 0, 1));
      await fixture.whenStable();

      triggerEl().click();
      await fixture.whenStable();

      const todayBtn = document.querySelector('.today-button') as HTMLButtonElement;
      todayBtn.click();
      await fixture.whenStable();

      const now = new Date();
      expect(host.value()?.getFullYear()).toBe(now.getFullYear());
      expect(host.value()?.getMonth()).toBe(now.getMonth());
      expect(host.value()?.getDate()).toBe(now.getDate());
      expect(triggerEl().getAttribute('aria-expanded')).toBe('false');
    });
  });

  describe('Signal Forms FormValueControl integration', () => {
    @Component({
      imports: [DatePicker, FormField],
      template: `
        <ng-date-picker
          id="dateField"
          [formField]="demoForm.eventDate"
          placeholder="Event date"
        />
        <button type="button" id="outside">Outside</button>
      `,
    })
    class FormHostComponent {
      readonly isDisabled = signal(false);
      readonly isReadonly = signal(false);
      readonly isHidden = signal(false);

      readonly model = signal<{ eventDate: Date | null }>({
        eventDate: null,
      });

      readonly demoForm = form(this.model, (path) => {
        required(path.eventDate);
        minDate(path.eventDate, new Date(2026, 11, 5));
        maxDate(path.eventDate, new Date(2026, 11, 25));
        disabled(path.eventDate, () => this.isDisabled());
        readonly(path.eventDate, () => this.isReadonly());
        hidden(path.eventDate, () => this.isHidden());
      });
    }

    let fixture: ComponentFixture<FormHostComponent>;
    let host: FormHostComponent;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [FormHostComponent],
      }).compileComponents();

      fixture = TestBed.createComponent(FormHostComponent);
      host = fixture.componentInstance;
      await fixture.whenStable();
    });

    function triggerEl(): HTMLElement {
      return fixture.nativeElement.querySelector('#dateField [ngCombobox]');
    }

    function inputEl(): HTMLInputElement {
      return fixture.nativeElement.querySelector('#dateField .date-input');
    }

    it('syncs Date | null value and minDate/maxDate rules with Signal Forms', async () => {
      expect(inputEl().value).toBe('');
      expect(inputEl().placeholder).toBe('Event date');
      expect(host.demoForm.eventDate().valid()).toBe(false);

      // Set month context via model then open to verify minDate/maxDate disabling
      host.model.set({ eventDate: new Date(2026, 11, 10) });
      await fixture.whenStable();
      expect(inputEl().value).toBe('12/10/2026');
      expect(host.demoForm.eventDate().valid()).toBe(true);

      triggerEl().click();
      await fixture.whenStable();

      const cells = Array.from(document.querySelectorAll('[ngGridCell]')) as HTMLElement[];
      const dec3 = cells.find(
        (el) =>
          !el.classList.contains('is-outside') &&
          el.querySelector('.day-number')?.textContent?.trim() === '3',
      )!;
      const dec18 = cells.find(
        (el) =>
          !el.classList.contains('is-outside') &&
          el.querySelector('.day-number')?.textContent?.trim() === '18',
      )!;

      expect(dec3.getAttribute('aria-disabled')).toBe('true');
      expect(dec18.getAttribute('aria-disabled')).toBe('false');

      dec18.click();
      await fixture.whenStable();

      expect(host.model().eventDate?.getDate()).toBe(18);
      expect(host.demoForm.eventDate().dirty()).toBe(true);
      expect(host.demoForm.eventDate().valid()).toBe(true);
    });

    it('marks field touched on blur and reflects invalid state', async () => {
      expect(host.demoForm.eventDate().touched()).toBe(false);
      expect(host.demoForm.eventDate().invalid()).toBe(true);
      expect(triggerEl().classList.contains('is-invalid')).toBe(false);

      const trigger = triggerEl();
      trigger.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      await fixture.whenStable();
      trigger.dispatchEvent(
        new FocusEvent('focusout', {
          bubbles: true,
          relatedTarget: fixture.nativeElement.querySelector('#outside'),
        }),
      );

      await new Promise((resolve) => setTimeout(resolve, 10));
      await fixture.whenStable();

      expect(host.demoForm.eventDate().touched()).toBe(true);
      expect(triggerEl().classList.contains('is-invalid')).toBe(true);
      expect(triggerEl().getAttribute('aria-invalid')).toBe('true');
    });

    it('propagates disabled, readonly, required, and hidden states', async () => {
      expect(triggerEl().getAttribute('aria-required')).toBe('true');

      host.isDisabled.set(true);
      await fixture.whenStable();
      expect(triggerEl().getAttribute('aria-disabled')).toBe('true');
      triggerEl().click();
      await fixture.whenStable();
      expect(triggerEl().getAttribute('aria-expanded')).toBe('false');

      host.isDisabled.set(false);
      host.isReadonly.set(true);
      await fixture.whenStable();
      expect(triggerEl().getAttribute('aria-readonly')).toBe('true');
      triggerEl().click();
      await fixture.whenStable();
      expect(triggerEl().getAttribute('aria-expanded')).toBe('false');

      host.isHidden.set(true);
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector('#dateField').hasAttribute('hidden')).toBe(true);
    });

    it('focuses input via focusBoundControl()', async () => {
      host.demoForm.eventDate().focusBoundControl();
      await fixture.whenStable();

      expect(document.activeElement).toBe(inputEl());
    });
  });
});

import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { disabled, form, FormField, hidden, readonly, required } from '@angular/forms/signals';
import { Select, SelectOption } from './select';

const LABEL_OPTIONS: SelectOption<string>[] = [
  { value: 'Important', icon: 'label' },
  { value: 'Starred', icon: 'star' },
  { value: 'Work', icon: 'work' },
  { value: 'Personal', icon: 'person', disabled: true },
];

describe('Select', () => {
  describe('standalone usage', () => {
    @Component({
      imports: [Select],
      template: `
        <ng-select
          [options]="options()"
          [multiple]="multiple()"
          [placeholder]="placeholder()"
          [(value)]="value"
        />
      `,
    })
    class HostComponent {
      readonly options = signal<SelectOption<string>[]>(LABEL_OPTIONS);
      readonly multiple = signal(false);
      readonly placeholder = signal('Select a label');
      readonly value = signal<string | string[] | null>(null);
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

    function optionEls(): HTMLElement[] {
      return Array.from(document.querySelectorAll('[ngOption]'));
    }

    it('renders placeholder when no value is selected', () => {
      expect(triggerEl().textContent).toContain('Select a label');
      expect(triggerEl().getAttribute('aria-expanded')).toBe('false');
    });

    it('selects a single option, displays icon and label, and closes popup', async () => {
      triggerEl().click();
      await fixture.whenStable();

      expect(triggerEl().getAttribute('aria-expanded')).toBe('true');
      const options = optionEls();
      expect(options.length).toBe(4);

      options[1].click(); // Starred
      await fixture.whenStable();

      expect(host.value()).toBe('Starred');
      expect(triggerEl().getAttribute('aria-expanded')).toBe('false');
      expect(triggerEl().textContent).toContain('Starred');
      expect(triggerEl().querySelector('.selected-label-icon')?.textContent?.trim()).toBe('star');
    });

    it('does not select or close on disabled option click in single mode', async () => {
      triggerEl().click();
      await fixture.whenStable();

      optionEls()[3].click(); // Personal (disabled)
      await fixture.whenStable();

      expect(host.value()).toBeNull();
      expect(triggerEl().getAttribute('aria-expanded')).toBe('true');
    });

    it('supports multiple selection as removable chips and keeps popup open', async () => {
      host.multiple.set(true);
      host.value.set([]);
      await fixture.whenStable();

      triggerEl().click();
      await fixture.whenStable();

      optionEls()[0].click(); // Important
      await fixture.whenStable();
      expect(host.value()).toEqual(['Important']);
      expect(triggerEl().getAttribute('aria-expanded')).toBe('true');

      let chips = Array.from(triggerEl().querySelectorAll('.chip')) as HTMLElement[];
      expect(chips.map((c) => c.querySelector('.chip-label')?.textContent?.trim())).toEqual([
        'Important',
      ]);
      expect(chips[0].querySelector('.chip-icon')?.textContent?.trim()).toBe('label');

      optionEls()[2].click(); // Work
      await fixture.whenStable();
      expect(host.value()).toEqual(['Important', 'Work']);

      chips = Array.from(triggerEl().querySelectorAll('.chip')) as HTMLElement[];
      expect(chips.map((c) => c.querySelector('.chip-label')?.textContent?.trim())).toEqual([
        'Important',
        'Work',
      ]);

      // Close popup and remove first chip via its remove button without reopening popup
      triggerEl().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await fixture.whenStable();
      expect(triggerEl().getAttribute('aria-expanded')).toBe('false');

      const removeBtn = triggerEl().querySelector('.chip-remove') as HTMLButtonElement;
      removeBtn.click();
      await fixture.whenStable();

      expect(host.value()).toEqual(['Work']);
      expect(triggerEl().getAttribute('aria-expanded')).toBe('false');
      chips = Array.from(triggerEl().querySelectorAll('.chip')) as HTMLElement[];
      expect(chips.map((c) => c.querySelector('.chip-label')?.textContent?.trim())).toEqual([
        'Work',
      ]);

      // Remove remaining chip and verify placeholder returns
      (triggerEl().querySelector('.chip-remove') as HTMLButtonElement).click();
      await fixture.whenStable();
      expect(host.value()).toEqual([]);
      expect(triggerEl().querySelectorAll('.chip').length).toBe(0);
      expect(triggerEl().textContent).toContain('Select a label');
    });

    it('supports keyboard navigation and selection in single mode', async () => {
      const trigger = triggerEl();
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      await fixture.whenStable();
      expect(trigger.getAttribute('aria-expanded')).toBe('true');

      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      await fixture.whenStable();
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await fixture.whenStable();

      expect(host.value()).toBe('Starred');
      expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });

    it('closes popup on Escape without changing selection', async () => {
      const trigger = triggerEl();
      trigger.click();
      await fixture.whenStable();
      expect(trigger.getAttribute('aria-expanded')).toBe('true');

      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await fixture.whenStable();
      expect(trigger.getAttribute('aria-expanded')).toBe('false');
      expect(host.value()).toBeNull();
    });

    it('renders empty state when options are empty', async () => {
      host.options.set([]);
      await fixture.whenStable();

      triggerEl().click();
      await fixture.whenStable();

      expect(document.querySelector('.select-empty')?.textContent?.trim()).toBe(
        'No options available',
      );
    });
  });

  describe('Signal Forms FormValueControl integration', () => {
    @Component({
      imports: [Select, FormField],
      template: `
        <ng-select
          id="single"
          [formField]="demoForm.single"
          [options]="options"
          placeholder="Pick one"
        />
        <ng-select
          id="multi"
          [formField]="demoForm.multi"
          [options]="options"
          multiple
          placeholder="Pick many"
        />
        <button type="button" id="outside">Outside</button>
      `,
    })
    class FormHostComponent {
      readonly options = LABEL_OPTIONS;
      readonly isDisabled = signal(false);
      readonly isReadonly = signal(false);
      readonly isHidden = signal(false);

      readonly model = signal<{
        single: string | null;
        multi: string[];
      }>({
        single: null,
        multi: ['Important'],
      });

      readonly demoForm = form(this.model, (path) => {
        required(path.single);
        disabled(path.single, () => this.isDisabled());
        readonly(path.single, () => this.isReadonly());
        hidden(path.single, () => this.isHidden());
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

    function singleTrigger(): HTMLElement {
      return fixture.nativeElement.querySelector('#single [ngCombobox]');
    }

    function multiTrigger(): HTMLElement {
      return fixture.nativeElement.querySelector('#multi [ngCombobox]');
    }

    it('syncs single and multi model values to and from Signal Form fields', async () => {
      expect(singleTrigger().textContent).toContain('Pick one');
      expect(multiTrigger().textContent).toContain('Important');

      singleTrigger().click();
      await fixture.whenStable();

      const singleOptions = Array.from(document.querySelectorAll('[ngOption]')) as HTMLElement[];
      singleOptions[2].click(); // Work
      await fixture.whenStable();

      expect(host.model().single).toBe('Work');
      expect(host.demoForm.single().value()).toBe('Work');
      expect(host.demoForm.single().dirty()).toBe(true);
      expect(host.demoForm.single().valid()).toBe(true);

      multiTrigger().click();
      await fixture.whenStable();

      const multiOptions = Array.from(document.querySelectorAll('[ngOption]')) as HTMLElement[];
      multiOptions[1].click(); // Starred
      await fixture.whenStable();

      expect(host.model().multi).toEqual(['Important', 'Starred']);
      expect(host.demoForm.multi().value()).toEqual(['Important', 'Starred']);
      const multiChips = Array.from(multiTrigger().querySelectorAll('.chip-label')).map((el) =>
        el.textContent?.trim(),
      );
      expect(multiChips).toEqual(['Important', 'Starred']);
    });

    it('marks field as touched on blur and reflects invalid state', async () => {
      expect(host.demoForm.single().touched()).toBe(false);
      expect(host.demoForm.single().invalid()).toBe(true);
      expect(singleTrigger().classList.contains('is-invalid')).toBe(false);

      const trigger = singleTrigger();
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

      expect(host.demoForm.single().touched()).toBe(true);
      expect(singleTrigger().classList.contains('is-invalid')).toBe(true);
      expect(singleTrigger().getAttribute('aria-invalid')).toBe('true');
    });

    it('propagates disabled, readonly, required, and hidden states from Signal Forms', async () => {
      expect(singleTrigger().getAttribute('aria-required')).toBe('true');

      host.isDisabled.set(true);
      await fixture.whenStable();
      expect(singleTrigger().getAttribute('aria-disabled')).toBe('true');

      singleTrigger().click();
      await fixture.whenStable();
      expect(singleTrigger().getAttribute('aria-expanded')).toBe('false');

      host.isDisabled.set(false);
      host.isReadonly.set(true);
      await fixture.whenStable();
      expect(singleTrigger().getAttribute('aria-readonly')).toBe('true');

      singleTrigger().click();
      await fixture.whenStable();
      expect(singleTrigger().getAttribute('aria-expanded')).toBe('false');

      host.isHidden.set(true);
      await fixture.whenStable();
      const singleHost: HTMLElement = fixture.nativeElement.querySelector('#single');
      expect(singleHost.hasAttribute('hidden')).toBe(true);
    });

    it('focuses the combobox trigger via focusBoundControl()', async () => {
      host.demoForm.single().focusBoundControl();
      await fixture.whenStable();

      expect(document.activeElement).toBe(singleTrigger());
    });
  });
});

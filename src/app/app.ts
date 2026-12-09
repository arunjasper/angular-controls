import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MultiSelect } from './controls/multi-select/multi-select';
import { Select } from './controls/select/select';
import { DatePicker } from './controls/date-picker/date-picker';
import { SingleSelect } from './controls/single-select/single-select';

@Component({
  imports: [Select, SingleSelect, MultiSelect, DatePicker],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('ng-controls');

  protected readonly fruits = signal([
    { value: 'apple', label: 'Apple' },
    { value: 'banana', label: 'Banana' },
    { value: 'orange', label: 'Orange' },
    { value: 'grape', label: 'Grape' },
    { value: 'strawberry', label: 'Strawberry' },
  ]);
}

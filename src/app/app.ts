import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DesignBoard } from '../features/design-board/design-board';

@Component({
  imports: [RouterOutlet, DesignBoard],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('SmartReports');
}

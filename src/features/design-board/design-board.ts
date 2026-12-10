import { Component, ElementRef, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';

const PAGE_WIDTH_MM = 210;
const PAGE_HEIGHT_MM = 297;
const GRID_STEP_MM = 5;

type ReportTextDraft = Pick<ReportTextElement, 'text' | 'xMm' | 'yMm' | 'widthMm' | 'heightMm'>;
type ResizeCorner = 'nw' | 'ne' | 'sw' | 'se';

interface ReportTextElement {
  id: string;
  kind: 'text';
  text: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
}

interface ElementMoveState {
  element: ReportTextElement;
  page: HTMLElement;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startXmm: number;
  startYmm: number;
}

interface ElementResizeState {
  element: ReportTextElement;
  page: HTMLElement;
  pointerId: number;
  corner: ResizeCorner;
  startClientX: number;
  startClientY: number;
  startXmm: number;
  startYmm: number;
  startWidthMm: number;
  startHeightMm: number;
}

@Component({
  imports: [FormsModule],
  selector: 'app-design-board',
  styleUrl: './design-board.css',
  templateUrl: './design-board.html',
})
export class DesignBoard {
  private readonly textEditorDialog =
    viewChild.required<ElementRef<HTMLDialogElement>>('textEditorDialog');
  private activeElementMove: ElementMoveState | null = null;
  private activeElementResize: ElementResizeState | null = null;

  protected readonly elements: ReportTextElement[] = [];
  protected selectedElementId: string | null = null;
  protected editingElement: ReportTextElement | null = null;
  protected draft: ReportTextDraft = {
    text: '',
    xMm: 0,
    yMm: 0,
    widthMm: 50,
    heightMm: 10,
  };

  protected beginElementMove(
    event: PointerEvent,
    element: ReportTextElement,
    page: HTMLElement,
  ): void {
    if (event.button !== 0 || !(event.currentTarget instanceof HTMLElement)) {
      return;
    }

    this.selectedElementId = element.id;

    event.currentTarget.setPointerCapture(event.pointerId);
    this.activeElementMove = {
      element,
      page,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startXmm: element.xMm,
      startYmm: element.yMm,
    };
  }

  protected moveElement(event: PointerEvent): void {
    const move = this.activeElementMove;
    if (!move || move.pointerId !== event.pointerId) return;

    const bounds = move.page.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return;

    move.element.xMm = this.snapToGrid(
      move.startXmm + ((event.clientX - move.startClientX) / bounds.width) * PAGE_WIDTH_MM,
      PAGE_WIDTH_MM - move.element.widthMm,
    );

    move.element.yMm = this.snapToGrid(
      move.startYmm + ((event.clientY - move.startClientY) / bounds.height) * PAGE_HEIGHT_MM,
      PAGE_HEIGHT_MM - move.element.heightMm,
    );
  }

  protected endElementMove(event: PointerEvent): void {
    if (this.activeElementMove?.pointerId === event.pointerId) {
      this.activeElementMove = null;
    }
  }

  protected clearSelection(event: PointerEvent, page: HTMLElement): void {
    if (event.target === page) {
      this.selectedElementId = null;
    }
  }

  protected openTextEditor(element: ReportTextElement): void {
    this.editingElement = element;
    this.draft = {
      text: element.text,
      xMm: element.xMm,
      yMm: element.yMm,
      widthMm: element.widthMm,
      heightMm: element.heightMm,
    };
    this.textEditorDialog().nativeElement.showModal();
  }

  protected saveTextEditor(event: Event): void {
    event.preventDefault();
    const element = this.editingElement;
    if (!element) return;

    element.text = this.draft.text;
    element.widthMm = this.snapToGrid(this.draft.widthMm, PAGE_WIDTH_MM);
    element.heightMm = this.snapToGrid(this.draft.heightMm, PAGE_HEIGHT_MM);
    element.xMm = this.snapToGrid(this.draft.xMm, PAGE_WIDTH_MM - element.widthMm);
    element.yMm = this.snapToGrid(this.draft.yMm, PAGE_HEIGHT_MM - element.heightMm);
    this.textEditorDialog().nativeElement.close();
  }

  protected cancelTextEditor(): void {
    this.textEditorDialog().nativeElement.close();
  }

  protected onTextEditorClosed(): void {
    this.editingElement = null;
  }

  protected startTextBoxDrag(event: DragEvent): void {
    event.dataTransfer?.setData('application/x-report-element', 'text');
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'copy';
    }
  }

  protected allowPageDrop(event: DragEvent): void {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  protected dropTextBox(event: DragEvent, page: HTMLElement): void {
    event.preventDefault();

    if (event.dataTransfer?.getData('application/x-report-element') !== 'text') {
      return;
    }

    const bounds = page.getBoundingClientRect();
    const widthMm = 50;
    const heightMm = 10;
    const xMm = ((event.clientX - bounds.left) / bounds.width) * 210 - widthMm / 2;
    const yMm = ((event.clientY - bounds.top) / bounds.height) * 297 - heightMm / 2;

    this.elements.push({
      id: crypto.randomUUID(),
      kind: 'text',
      text: 'New text',
      xMm: this.snapToGrid(xMm, PAGE_WIDTH_MM - widthMm),
      yMm: this.snapToGrid(yMm, PAGE_HEIGHT_MM - heightMm),
      widthMm,
      heightMm,
    });
  }

  private snapToGrid(value: number, max: number, min = 0): number {
    const maxGridValue = Math.floor(max / GRID_STEP_MM) * GRID_STEP_MM;
    const minGridValue = Math.ceil(min / GRID_STEP_MM) * GRID_STEP_MM;
    const snapped = Math.round(value / GRID_STEP_MM) * GRID_STEP_MM;
    return Math.min(maxGridValue, Math.max(minGridValue, snapped));
  }

  protected beginElementResize(
    event: PointerEvent,
    element: ReportTextElement,
    page: HTMLElement,
    corner: ResizeCorner,
  ): void {
    event.stopPropagation();
    if (event.button !== 0 || !(event.currentTarget instanceof HTMLElement)) return;
    this.selectedElementId = element.id;
    event.currentTarget.setPointerCapture(event.pointerId);
    this.activeElementResize = {
      element,
      page,
      pointerId: event.pointerId,
      corner,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startXmm: element.xMm,
      startYmm: element.yMm,
      startWidthMm: element.widthMm,
      startHeightMm: element.heightMm,
    };
  }

  protected resizeElement(event: PointerEvent): void {
    event.stopPropagation();
    const resize = this.activeElementResize;
    if (!resize || resize.pointerId !== event.pointerId) return;

    const bounds = resize.page.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return;

    const deltaXmm = ((event.clientX - resize.startClientX) / bounds.width) * PAGE_WIDTH_MM;
    const deltaYmm = ((event.clientY - resize.startClientY) / bounds.height) * PAGE_HEIGHT_MM;
    const movesLeft = resize.corner.includes('w');
    const movesTop = resize.corner.includes('n');
    const widthMm = this.snapToGrid(
      resize.startWidthMm + (movesLeft ? -deltaXmm : deltaXmm),
      movesLeft
        ? resize.startXmm + resize.startWidthMm
        : PAGE_WIDTH_MM - resize.startXmm,
      GRID_STEP_MM,
    );
    const heightMm = this.snapToGrid(
      resize.startHeightMm + (movesTop ? -deltaYmm : deltaYmm),
      movesTop
        ? resize.startYmm + resize.startHeightMm
        : PAGE_HEIGHT_MM - resize.startYmm,
      GRID_STEP_MM,
    );

    resize.element.widthMm = widthMm;
    resize.element.heightMm = heightMm;
    resize.element.xMm = movesLeft
      ? resize.startXmm + resize.startWidthMm - widthMm
      : resize.startXmm;
    resize.element.yMm = movesTop
      ? resize.startYmm + resize.startHeightMm - heightMm
      : resize.startYmm;
  }

  protected endElementResize(event: PointerEvent): void {
    event.stopPropagation();
    if (this.activeElementResize?.pointerId === event.pointerId) {
      this.activeElementResize = null;
    }
  }
}

export { downloadArchitecturePng } from './download.js';

export interface Step {
  id: string;
  label: string;
  description?: string;
}

export type MapStep = Readonly<Required<Step>>;

export interface MapOptions {
  steps: readonly Step[];
  /** Accessible name of this map. */
  label?: string;
  /** ID of the detail region controlled by the step buttons. */
  controls?: string;
  /** Supply a trusted decorative node, such as a canvas. */
  renderIcon?: (step: MapStep, index: number) => Node;
  /** Replaces default detail rendering. Receives null and -1 on reset. */
  onChange?: (step: MapStep | null, index: number) => void;
}

export interface MapController {
  readonly selectedId: string | null;
  select(id: string): void;
  reset(options?: { restoreFocus?: boolean }): void;
  destroy(): void;
}

export function createMap(host: HTMLElement, options: MapOptions): MapController;
export function normalizeSteps(steps: readonly Step[]): readonly MapStep[];
export function focusIndex(key: string, current: number, count: number, rtl?: boolean): number | null;

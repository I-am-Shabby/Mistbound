type Direction = 'up' | 'down' | 'left' | 'right';

const DIRECTION_BY_CODE: Readonly<Record<string, Direction>> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};

const CAPTURED_CODES = new Set([
  ...Object.keys(DIRECTION_BY_CODE),
  'Space',
  'ShiftLeft',
  'ShiftRight',
  'KeyR',
]);

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target.isContentEditable ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  );
}

export class InputController {
  private readonly pressedCodes = new Set<string>();
  private readonly pointerDirections = new Map<number, Direction>();
  private readonly abortController = new AbortController();
  private dashQueued = false;
  private restartQueued = false;

  constructor(target: Window, root: Document | HTMLElement) {
    const listenerOptions = { signal: this.abortController.signal };

    target.addEventListener(
      'keydown',
      (event) => {
        if (isEditableTarget(event.target) || !CAPTURED_CODES.has(event.code)) {
          return;
        }

        event.preventDefault();
        if (DIRECTION_BY_CODE[event.code]) {
          this.pressedCodes.add(event.code);
          return;
        }

        if (event.repeat) {
          return;
        }

        if (event.code === 'Space' || event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
          this.dashQueued = true;
        } else if (event.code === 'KeyR') {
          this.restartQueued = true;
        }
      },
      listenerOptions,
    );

    target.addEventListener(
      'keyup',
      (event) => {
        this.pressedCodes.delete(event.code);
      },
      listenerOptions,
    );

    target.addEventListener(
      'blur',
      () => {
        this.pressedCodes.clear();
        this.pointerDirections.clear();
      },
      listenerOptions,
    );

    root.addEventListener(
      'pointerdown',
      (event) => {
        if (!(event.target instanceof Element)) {
          return;
        }

        const pointerId = 'pointerId' in event ? event.pointerId : undefined;
        if (typeof pointerId !== 'number') {
          return;
        }

        const directionButton = event.target.closest<HTMLButtonElement>('[data-direction]');
        if (directionButton) {
          event.preventDefault();
          const direction = directionButton.dataset.direction as Direction | undefined;
          if (direction) {
            directionButton.setPointerCapture?.(pointerId);
            this.pointerDirections.set(pointerId, direction);
          }
          return;
        }

        const actionButton = event.target.closest<HTMLButtonElement>('[data-action="dash"]');
        if (actionButton) {
          event.preventDefault();
          this.dashQueued = true;
        }
      },
      listenerOptions,
    );

    const releasePointer = (event: PointerEvent) => {
      this.pointerDirections.delete(event.pointerId);
    };

    target.addEventListener('pointerup', releasePointer, listenerOptions);
    target.addEventListener('pointercancel', releasePointer, listenerOptions);
    target.addEventListener('lostpointercapture', releasePointer, listenerOptions);
  }

  axes(): { moveX: number; moveY: number } {
    const directions = new Set<Direction>(this.pointerDirections.values());
    for (const code of this.pressedCodes) {
      const direction = DIRECTION_BY_CODE[code];
      if (direction) {
        directions.add(direction);
      }
    }

    return {
      moveX: Number(directions.has('right')) - Number(directions.has('left')),
      moveY: Number(directions.has('down')) - Number(directions.has('up')),
    };
  }

  consumeDash(): boolean {
    const queued = this.dashQueued;
    this.dashQueued = false;
    return queued;
  }

  requeueDash(): void {
    this.dashQueued = true;
  }

  consumeRestart(): boolean {
    const queued = this.restartQueued;
    this.restartQueued = false;
    return queued;
  }

  dispose(): void {
    this.abortController.abort();
    this.pressedCodes.clear();
    this.pointerDirections.clear();
  }
}

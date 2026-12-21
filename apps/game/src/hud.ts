import { DASH_FEATURE_ID, type DashState } from '@open-indie/feature-dash';
import type { GameSimulation } from '@open-indie/simulation';

function requireElement<T extends HTMLElement>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Required UI element not found: ${selector}`);
  }
  return element;
}

function formatTime(seconds: number): string {
  const wholeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(wholeSeconds / 60)
    .toString()
    .padStart(2, '0');
  const remainder = (wholeSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}

export class Hud {
  private readonly scoreValue: HTMLElement;
  private readonly scoreProgress: HTMLElement;
  private readonly healthPips: HTMLElement;
  private readonly healthIcons: HTMLSpanElement[];
  private readonly timeValue: HTMLElement;
  private readonly dashValue: HTMLElement;
  private readonly dashProgress: HTMLElement;
  private readonly dashPanel: HTMLElement;
  private readonly overlay: HTMLElement;
  private readonly overlayKicker: HTMLElement;
  private readonly overlayTitle: HTMLElement;
  private readonly overlaySummary: HTMLElement;
  private readonly liveRegion: HTMLElement;
  private readonly unsubscribe: Array<() => void> = [];
  private readonly abortController = new AbortController();
  private readonly textCache = new WeakMap<HTMLElement, string>();
  private lastOverlayStatus = 'playing';

  constructor(
    private readonly simulation: GameSimulation,
    root: Document,
  ) {
    this.scoreValue = requireElement(root, '#score-value');
    this.scoreProgress = requireElement(root, '#score-progress');
    this.healthPips = requireElement(root, '#health-pips');
    this.timeValue = requireElement(root, '#time-value');
    this.dashValue = requireElement(root, '#dash-value');
    this.dashProgress = requireElement(root, '#dash-progress');
    this.dashPanel = requireElement(root, '#dash-panel');
    this.overlay = requireElement(root, '#game-overlay');
    this.overlayKicker = requireElement(root, '#overlay-kicker');
    this.overlayTitle = requireElement(root, '#overlay-title');
    this.overlaySummary = requireElement(root, '#overlay-summary');
    this.liveRegion = requireElement(root, '#live-region');
    const restartButton = requireElement<HTMLButtonElement>(root, '#restart-button');
    const moduleList = requireElement(root, '#module-list');

    const maxHealth = simulation.config.player.maxHealth;
    this.healthIcons = Array.from({ length: maxHealth }, (_, index) => {
      const icon = document.createElement('span');
      icon.className = 'health-pip';
      icon.textContent = '◆';
      icon.setAttribute('aria-hidden', 'true');
      icon.dataset.index = String(index);
      this.healthPips.append(icon);
      return icon;
    });

    moduleList.textContent = simulation
      .getFeatures()
      .map((feature) => feature.displayName)
      .join(' · ');

    restartButton.addEventListener(
      'click',
      () => {
        this.simulation.reset();
        this.announce('新一局开始');
        restartButton.blur();
      },
      { signal: this.abortController.signal },
    );

    this.unsubscribe.push(
      simulation.events.on('mote:collected', ({ value, score }) => {
        this.announce(`收集星芽，加 ${value} 分，当前 ${score} 分`);
      }),
      simulation.events.on('hazard:hit', ({ health }) => {
        this.announce(`受到撞击，剩余完整度 ${health}`);
      }),
      simulation.events.on('game:over', ({ result, score, elapsed }) => {
        this.announce(
          result === 'won'
            ? `任务完成，${score} 分，用时 ${formatTime(elapsed)}`
            : `信号中断，最终 ${score} 分`,
        );
      }),
      simulation.events.on('game:reset', () => {
        this.lastOverlayStatus = 'playing';
      }),
    );

    this.render();
  }

  render(): void {
    const state = this.simulation.getState();
    const targetScore = this.simulation.config.targetScore;
    const scoreRatio = Math.min(1, state.score / targetScore);

    this.writeText(this.scoreValue, `${state.score} / ${targetScore}`);
    this.scoreProgress.style.transform = `scaleX(${scoreRatio.toFixed(4)})`;
    this.writeText(this.timeValue, formatTime(state.elapsed));

    this.healthIcons.forEach((icon, index) => {
      icon.classList.toggle('is-empty', index >= state.player.health);
    });
    this.healthPips.setAttribute(
      'aria-label',
      `剩余生命 ${Math.max(0, state.player.health)} / ${state.player.maxHealth}`,
    );

    this.renderDash();

    if (state.status === 'playing') {
      this.overlay.hidden = true;
      this.lastOverlayStatus = 'playing';
      return;
    }

    if (this.lastOverlayStatus !== state.status) {
      this.lastOverlayStatus = state.status;
      this.overlay.hidden = false;
      if (state.status === 'won') {
        this.overlayKicker.textContent = '任务完成 / LINK ESTABLISHED';
        this.overlayTitle.textContent = '回路已点亮';
        this.overlaySummary.textContent = `全部星芽回收完毕，用时 ${formatTime(state.elapsed)}。`;
      } else {
        this.overlayKicker.textContent = '信号中断 / LINK LOST';
        this.overlayTitle.textContent = '机体离线';
        this.overlaySummary.textContent = `你带回了 ${state.score} 分星芽能量，再试一次。`;
      }
    }
  }

  destroy(): void {
    this.abortController.abort();
    for (const stop of this.unsubscribe) {
      stop();
    }
    this.unsubscribe.length = 0;
  }

  private renderDash(): void {
    const dashEnabled = this.simulation.hasFeature(DASH_FEATURE_ID);
    this.dashPanel.classList.toggle('is-disabled', !dashEnabled);

    if (!dashEnabled) {
      this.writeText(this.dashValue, '已关闭');
      this.dashProgress.style.transform = 'scaleX(0)';
      return;
    }

    const dash = this.simulation.getFeatureState<DashState>(DASH_FEATURE_ID);
    const ready = dash.cooldownRemaining <= 0;
    const cooldownSeconds = this.simulation.config.dash.cooldownSeconds;
    const recovery = ready
      ? 1
      : Math.min(1, Math.max(0, 1 - dash.cooldownRemaining / cooldownSeconds));

    this.writeText(this.dashValue, ready ? '就绪' : `${dash.cooldownRemaining.toFixed(1)}s`);
    this.dashProgress.style.transform = `scaleX(${recovery.toFixed(4)})`;
  }

  private writeText(element: HTMLElement, value: string): void {
    if (this.textCache.get(element) === value) {
      return;
    }
    element.textContent = value;
    this.textCache.set(element, value);
  }

  private announce(message: string): void {
    this.liveRegion.textContent = '';
    requestAnimationFrame(() => {
      this.liveRegion.textContent = message;
    });
  }
}

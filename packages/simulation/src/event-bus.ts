import type { GameEventBus, GameEventMap } from '@open-indie/contracts';

type ErasedListener = (payload: unknown) => void;

export class InMemoryEventBus implements GameEventBus {
  private readonly listeners = new Map<keyof GameEventMap, Set<ErasedListener>>();

  on<K extends keyof GameEventMap>(
    type: K,
    listener: (payload: GameEventMap[K]) => void,
  ): () => void {
    let bucket = this.listeners.get(type);
    if (!bucket) {
      bucket = new Set<ErasedListener>();
      this.listeners.set(type, bucket);
    }

    const erasedListener = listener as ErasedListener;
    bucket.add(erasedListener);

    return () => {
      bucket.delete(erasedListener);
      if (bucket.size === 0) {
        this.listeners.delete(type);
      }
    };
  }

  emit<K extends keyof GameEventMap>(type: K, payload: GameEventMap[K]): void {
    const bucket = this.listeners.get(type);
    if (!bucket) {
      return;
    }

    for (const listener of [...bucket]) {
      (listener as (payload: GameEventMap[K]) => void)(payload);
    }
  }
}

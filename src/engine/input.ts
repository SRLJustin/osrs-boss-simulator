// Input queue (docs/engine.md 3.2, 14): a FIFO of event-stamped packets. Nothing is dropped; take() hands a tick
// every packet stamped before its boundary (minus the simulated input lag), the rest wait in order.

import type { CreateInputQueue, InputPacket } from '../shared';

export const createInputQueue: CreateInputQueue = () => {
  let queue: InputPacket[] = [];
  return {
    push(packet) {
      queue.push(packet);
    },
    take(boundary, delayMs) {
      const cut = boundary - Math.max(0, delayMs);
      const out: InputPacket[] = [];
      const keep: InputPacket[] = [];
      for (const p of queue) (p.t < cut ? out : keep).push(p);
      queue = keep;
      return out;
    },
    pending: () => queue,
    clear() {
      queue = [];
    },
  };
};

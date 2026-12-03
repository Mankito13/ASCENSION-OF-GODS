// Generic zero-allocation Object Pool for 60 FPS gameplay

export class ObjectPool {
  /**
   * @param {Function} factory Creates a new inactive pool item
   * @param {Function} onAcquire Called when item is acquired (item, ...args)
   * @param {Function} onRelease Called when item is returned to pool (item)
   * @param {number} initialSize Pre-allocated count
   */
  constructor(factory, onAcquire, onRelease, initialSize = 32) {
    this.factory = factory;
    this.onAcquire = onAcquire;
    this.onRelease = onRelease;
    this.free = [];
    this.active = [];

    for (let i = 0; i < initialSize; i++) {
      const item = this.factory();
      this.onRelease(item);
      this.free.push(item);
    }
  }

  acquire(...args) {
    let item;
    if (this.free.length > 0) {
      item = this.free.pop();
    } else {
      item = this.factory();
    }
    this.onAcquire(item, ...args);
    this.active.push(item);
    return item;
  }

  releaseAt(index) {
    const item = this.active[index];
    this.onRelease(item);
    // Swap-and-pop for O(1) removal
    const last = this.active.length - 1;
    if (index !== last) {
      this.active[index] = this.active[last];
    }
    this.active.pop();
    this.free.push(item);
  }

  releaseAll() {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const item = this.active[i];
      this.onRelease(item);
      this.free.push(item);
    }
    this.active.length = 0;
  }
}

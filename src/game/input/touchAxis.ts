/**
 * Mobile input crosses into Phaser through this plain mutable singleton, never
 * through React state. React writes to it on pointer events; the Scene reads it
 * in update(). Routing 60fps input through setState would re-render the whole
 * overlay every frame.
 */
class TouchAxis {
  up = false;
  down = false;
  left = false;
  right = false;
  private interactQueued = false;

  press(dir: "up" | "down" | "left" | "right", value: boolean) {
    this[dir] = value;
  }

  queueInteract() {
    this.interactQueued = true;
  }

  /** Consuming read — returns true at most once per queued press. */
  consumeInteract() {
    const v = this.interactQueued;
    this.interactQueued = false;
    return v;
  }

  reset() {
    this.up = this.down = this.left = this.right = false;
    this.interactQueued = false;
  }
}

export const touchAxis = new TouchAxis();

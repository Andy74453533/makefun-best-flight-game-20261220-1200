// Keyboard + mouse steering. Keys are tracked as a set; the flight model
// reads smoothed axes each frame. Mouse offset from centre banks/pitches.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, active: false };
    this.pressed = new Set(); // edge-triggered, cleared each frame by main
    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
      this.mouse.active = true;
    });
    canvas.addEventListener('pointerdown', () => { this.pressed.add('mouse'); this.keys.add('mouse'); });
    addEventListener('pointerup', () => this.keys.delete('mouse'));
  }
  down(...ks) { return ks.some((k) => this.keys.has(k)); }
  hit(...ks) { return ks.some((k) => this.pressed.has(k)); }
  // -1..1 axes: bank (right positive), pitch (climb positive), throttle delta.
  axes() {
    let bank = (this.down('d', 'arrowright') ? 1 : 0) - (this.down('a', 'arrowleft') ? 1 : 0);
    let pitch = (this.down('w', 'arrowup') ? 1 : 0) - (this.down('s', 'arrowdown') ? 1 : 0);
    if (bank === 0 && this.mouse.active && Math.abs(this.mouse.x) > 0.12) bank = this.mouse.x * 1.15;
    if (pitch === 0 && this.mouse.active && Math.abs(this.mouse.y) > 0.14) pitch = -this.mouse.y * 1.05;
    const throttle = (this.down('shift') ? 1 : 0) - (this.down('control', 'c') ? 1 : 0);
    return {
      bank: Math.max(-1, Math.min(1, bank)),
      pitch: Math.max(-1, Math.min(1, pitch)),
      throttle,
      action: this.down(' ', 'mouse'),       // scoop / drop water
      flare: this.hit('f'),
    };
  }
  endFrame() { this.pressed.clear(); }
}

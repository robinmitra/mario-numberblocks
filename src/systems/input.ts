/**
 * Unified input for local co-op.
 *
 * Every controller and each half of the keyboard is a "device". Devices are polled once per frame and
 * expose simple held/pressed state, so game code never cares whether a player is using an Xbox pad,
 * a PlayStation pad or the keyboard.
 *
 * We read `navigator.getGamepads()` directly rather than using Phaser's gamepad plugin: it is
 * simpler, works the same in every scene, and is easy to fake in automated tests.
 */

export type Button = 'jump' | 'action' | 'back' | 'bubble' | 'start';

export interface ControlState {
  x: number; // -1..1
  y: number; // -1..1 (down is positive)
  jump: boolean;
  action: boolean;
  back: boolean;
  bubble: boolean;
  start: boolean;
}

const emptyState = (): ControlState => ({
  x: 0, y: 0, jump: false, action: false, back: false, bubble: false, start: false,
});

export type DeviceKind = 'gamepad' | 'keyboard';

export class Device {
  cur: ControlState = emptyState();
  prev: ControlState = emptyState();
  connected = true;

  constructor(
    readonly id: string,
    readonly kind: DeviceKind,
    readonly label: string,
  ) {}

  held(b: Button): boolean {
    return this.cur[b];
  }

  pressed(b: Button): boolean {
    return this.cur[b] && !this.prev[b];
  }

  released(b: Button): boolean {
    return !this.cur[b] && this.prev[b];
  }

  /** True on the frame any button (or a firm stick push) starts. */
  anyPressed(): boolean {
    const buttons: Button[] = ['jump', 'action', 'back', 'bubble', 'start'];
    return buttons.some((b) => this.pressed(b));
  }

  /** Horizontal direction just pushed (-1, 0 or 1) - for menu navigation. */
  xPressed(): number {
    const now = Math.abs(this.cur.x) > 0.5 ? Math.sign(this.cur.x) : 0;
    const before = Math.abs(this.prev.x) > 0.5 ? Math.sign(this.prev.x) : 0;
    return now !== before ? now : 0;
  }
}

const DEADZONE = 0.3;

// Standard Gamepad mapping indices (Xbox name / PlayStation name).
const BTN = {
  A: 0, // A / Cross
  B: 1, // B / Circle
  X: 2, // X / Square
  Y: 3, // Y / Triangle
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  START: 9, // Menu / Options
  UP: 12,
  DOWN: 13,
  LEFT: 14,
  RIGHT: 15,
};

interface KeyboardLayout {
  id: string;
  label: string;
  left: string[];
  right: string[];
  up: string[];
  down: string[];
  jump: string[];
  action: string[];
  back: string[];
  bubble: string[];
  start: string[];
}

const KEYBOARD_LAYOUTS: KeyboardLayout[] = [
  {
    id: 'kb:wasd',
    label: 'Keys W A S D',
    left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'],
    jump: ['KeyW', 'Space'], action: ['KeyE'], back: ['KeyX'], bubble: ['KeyQ'], start: ['Enter'],
  },
  {
    id: 'kb:arrows',
    label: 'Arrow keys',
    left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
    jump: ['ArrowUp'], action: ['Slash'], back: ['Backspace'], bubble: ['Period'], start: ['Enter'],
  },
];

const PREVENT_DEFAULT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash', 'Backspace']);

class InputHub {
  private devices = new Map<string, Device>();
  private keys = new Set<string>();
  private lastPollFrame = -1;
  private listeners: Array<() => void> = [];

  constructor() {
    for (const layout of KEYBOARD_LAYOUTS) {
      this.devices.set(layout.id, new Device(layout.id, 'keyboard', layout.label));
    }
    window.addEventListener('keydown', (e) => {
      if (PREVENT_DEFAULT.has(e.code)) e.preventDefault();
      this.keys.add(e.code);
      this.fireInteraction();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('pointerdown', () => this.fireInteraction());
    window.addEventListener('touchend', () => this.fireInteraction());
  }

  /** Called on any real user gesture (needed to unlock audio on Safari/iPad). */
  onInteraction(fn: () => void): void {
    this.listeners.push(fn);
  }

  private fireInteraction(): void {
    for (const fn of this.listeners) fn();
  }

  /** Poll all devices. Safe to call from several scenes; only the first call per frame does work. */
  poll(frame: number): void {
    if (frame === this.lastPollFrame) return;
    this.lastPollFrame = frame;

    for (const d of this.devices.values()) {
      d.prev = d.cur;
    }

    // Keyboard halves.
    const k = (codes: string[]) => codes.some((c) => this.keys.has(c));
    for (const layout of KEYBOARD_LAYOUTS) {
      const d = this.devices.get(layout.id)!;
      d.cur = {
        x: (k(layout.right) ? 1 : 0) - (k(layout.left) ? 1 : 0),
        y: (k(layout.down) ? 1 : 0) - (k(layout.up) ? 1 : 0),
        jump: k(layout.jump),
        action: k(layout.action),
        back: k(layout.back),
        bubble: k(layout.bubble),
        start: k(layout.start),
      };
    }

    // Gamepads.
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    const seen = new Set<string>();
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      const id = `pad:${pad.index}`;
      seen.add(id);
      let d = this.devices.get(id);
      if (!d) {
        d = new Device(id, 'gamepad', describePad(pad.id));
        this.devices.set(id, d);
      }
      d.connected = true;
      d.cur = readPad(pad);
    }
    for (const d of this.devices.values()) {
      if (d.kind === 'gamepad' && !seen.has(d.id)) {
        d.connected = false;
        d.cur = emptyState();
      }
    }
    if (this.devices.size > 0 && [...this.devices.values()].some((d) => d.kind === 'gamepad' && d.anyPressed())) {
      // Gamepad presses do not count as a user gesture for audio in every browser, but try anyway.
      this.fireInteraction();
    }
  }

  get(id: string): Device | undefined {
    return this.devices.get(id);
  }

  all(): Device[] {
    return [...this.devices.values()];
  }
}

function readPad(pad: Gamepad): ControlState {
  const b = (i: number) => {
    const btn = pad.buttons[i];
    return !!btn && (btn.pressed || btn.value > 0.5);
  };
  let x = pad.axes[0] ?? 0;
  let y = pad.axes[1] ?? 0;
  if (Math.abs(x) < DEADZONE) x = 0;
  if (Math.abs(y) < DEADZONE) y = 0;
  if (b(BTN.LEFT)) x = -1;
  if (b(BTN.RIGHT)) x = 1;
  if (b(BTN.UP)) y = -1;
  if (b(BTN.DOWN)) y = 1;
  return {
    x,
    y,
    // Both bottom face buttons jump, so mashing always does something sensible.
    jump: b(BTN.A) || b(BTN.X),
    action: b(BTN.Y),
    back: b(BTN.B),
    bubble: b(BTN.LB) || b(BTN.RB) || b(BTN.LT) || b(BTN.RT),
    start: b(BTN.START),
  };
}

function describePad(rawId: string): string {
  const id = rawId.toLowerCase();
  if (id.includes('dualsense') || id.includes('dualshock') || id.includes('playstation') || id.includes('054c')) {
    return 'PlayStation controller';
  }
  if (id.includes('xbox') || id.includes('045e') || id.includes('xinput')) return 'Xbox controller';
  if (id.includes('pro controller') || id.includes('057e')) return 'Switch controller';
  return 'Controller';
}

export const input = new InputHub();

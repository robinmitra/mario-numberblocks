/**
 * Unified input.
 *
 * Every controller, each half of the keyboard and the on-screen touch buttons is a "device".
 * Devices are polled once per frame. A `Controller` merges any set of devices, so single-player
 * reads from everything at once, while co-op gives each hero its own devices.
 *
 * We read `navigator.getGamepads()` directly and keep Phaser's own keyboard/gamepad plugins off,
 * so inputs are never counted twice.
 */

export type Button = 'jump' | 'fire' | 'down' | 'pause' | 'confirm' | 'back' | 'prevDiff' | 'nextDiff';
const BUTTONS: Button[] = ['jump', 'fire', 'down', 'pause', 'confirm', 'back', 'prevDiff', 'nextDiff'];

export interface ControlState {
  x: number; // -1..1
  y: number; // -1..1 (down is positive)
  jump: boolean;
  fire: boolean;
  down: boolean;
  pause: boolean;
  confirm: boolean;
  back: boolean;
  prevDiff: boolean;
  nextDiff: boolean;
}

export const emptyState = (): ControlState => ({
  x: 0, y: 0, jump: false, fire: false, down: false, pause: false, confirm: false, back: false, prevDiff: false, nextDiff: false,
});

export type DeviceKind = 'gamepad' | 'keyboard' | 'touch';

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

  anyPressed(): boolean {
    return BUTTONS.some((b) => this.pressed(b));
  }

  xPressed(): number {
    return dirPressed(this.cur.x, this.prev.x);
  }

  yPressed(): number {
    return dirPressed(this.cur.y, this.prev.y);
  }
}

function dirPressed(cur: number, prev: number): number {
  const now = Math.abs(cur) > 0.5 ? Math.sign(cur) : 0;
  const before = Math.abs(prev) > 0.5 ? Math.sign(prev) : 0;
  return now !== before ? now : 0;
}

/** Merges several devices into one set of controls. */
export class Controller {
  cur: ControlState = emptyState();
  prev: ControlState = emptyState();

  /** `null` means "every device". */
  constructor(public deviceIds: string[] | null = null) {}

  update(): void {
    const devices = this.deviceIds ? this.deviceIds.map((id) => input.get(id)).filter((d): d is Device => !!d) : input.all();
    this.cur = merge(devices.map((d) => d.cur));
    this.prev = merge(devices.map((d) => d.prev));
  }

  held(b: Button): boolean {
    return this.cur[b];
  }

  pressed(b: Button): boolean {
    return this.cur[b] && !this.prev[b];
  }

  xPressed(): number {
    return dirPressed(this.cur.x, this.prev.x);
  }

  yPressed(): number {
    return dirPressed(this.cur.y, this.prev.y);
  }
}

function merge(states: ControlState[]): ControlState {
  const out = emptyState();
  for (const s of states) {
    out.x += s.x;
    out.y += s.y;
    for (const b of BUTTONS) out[b] ||= s[b];
  }
  out.x = Math.max(-1, Math.min(1, out.x));
  out.y = Math.max(-1, Math.min(1, out.y));
  return out;
}

const DEADZONE = 0.3;

// Standard Gamepad mapping indices (Xbox name / PlayStation name).
const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

interface KeyboardLayout {
  id: string;
  label: string;
  left: string[];
  right: string[];
  up: string[];
  down: string[];
  jump: string[];
  fire: string[];
  pause: string[];
  confirm: string[];
  back: string[];
}

/**
 * Two keyboard "devices" so two people can share one keyboard in co-op
 * (Mario on WASD + F, the Numberblock on the arrows + Enter). In single-player both are merged.
 */
const KEYBOARD_LAYOUTS: KeyboardLayout[] = [
  {
    id: 'kb:wasd',
    label: 'Keyboard W A S D',
    left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'],
    jump: ['KeyW', 'Space'], fire: ['KeyF', 'KeyX', 'ShiftLeft'],
    pause: ['KeyP', 'Escape'], confirm: ['Space', 'Enter', 'NumpadEnter'], back: ['Escape'],
  },
  {
    id: 'kb:arrows',
    label: 'Keyboard arrows',
    left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
    jump: ['ArrowUp'], fire: ['Enter', 'NumpadEnter', 'ShiftRight', 'Slash'],
    pause: ['KeyP', 'Escape'], confirm: ['Enter', 'NumpadEnter'], back: ['Escape', 'Backspace'],
  },
];

const PREVENT_DEFAULT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash', 'Backspace', 'Tab']);

class InputHub {
  private devices = new Map<string, Device>();
  /** Keys physically held right now. */
  private keys = new Set<string>();
  /** Keys pressed since the last poll (so a tap shorter than a frame still counts). */
  private tapped = new Set<string>();
  /** What the game sees this frame and last frame. */
  private seenKeys = new Set<string>();
  private seenPrev = new Set<string>();
  private lastPollFrame = -1;
  private listeners: Array<() => void> = [];
  private keyListeners: Array<() => void> = [];
  readonly touch: Device;
  /** The touch-button overlay registers a function that reports which buttons fingers are on. */
  touchProvider: (() => ControlState) | null = null;

  constructor() {
    for (const layout of KEYBOARD_LAYOUTS) {
      this.devices.set(layout.id, new Device(layout.id, 'keyboard', layout.label));
    }
    this.touch = new Device('touch', 'touch', 'Touch buttons');
    this.devices.set('touch', this.touch);
    window.addEventListener('keydown', (e) => {
      if (PREVENT_DEFAULT.has(e.code)) e.preventDefault();
      if (!e.repeat) this.tapped.add(e.code);
      this.keys.add(e.code);
      this.fireInteraction();
      for (const fn of this.keyListeners) fn();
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

  /** Called on any keyboard press (used to hide touch buttons in Auto mode). */
  onKey(fn: () => void): void {
    this.keyListeners.push(fn);
  }

  private fireInteraction(): void {
    for (const fn of this.listeners) fn();
  }

  /** Raw key edge, for one-off shortcuts such as 1/2/3, Tab and M. */
  keyPressed(code: string): boolean {
    return this.seenKeys.has(code) && !this.seenPrev.has(code);
  }

  /** Poll all devices. Safe to call from several scenes; only the first call per frame does work. */
  poll(frame: number): void {
    if (frame === this.lastPollFrame) return;
    this.lastPollFrame = frame;

    this.seenPrev = this.seenKeys;
    this.seenKeys = new Set([...this.keys, ...this.tapped]);
    this.tapped.clear();

    for (const d of this.devices.values()) {
      d.prev = d.cur;
    }

    const k = (codes: string[]) => codes.some((c) => this.seenKeys.has(c));
    for (const layout of KEYBOARD_LAYOUTS) {
      const d = this.devices.get(layout.id)!;
      d.cur = {
        x: (k(layout.right) ? 1 : 0) - (k(layout.left) ? 1 : 0),
        y: (k(layout.down) ? 1 : 0) - (k(layout.up) ? 1 : 0),
        jump: k(layout.jump),
        fire: k(layout.fire),
        down: k(layout.down),
        pause: k(layout.pause),
        confirm: k(layout.confirm),
        back: k(layout.back),
        prevDiff: false,
        nextDiff: false,
      };
    }

    this.touch.cur = this.touchProvider ? this.touchProvider() : emptyState();

    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    const seen = new Set<string>();
    let padPressed = false;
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
      if (d.anyPressed()) padPressed = true;
    }
    for (const d of this.devices.values()) {
      if (d.kind === 'gamepad' && !seen.has(d.id)) {
        d.connected = false;
        d.cur = emptyState();
      }
    }
    if (padPressed) this.fireInteraction();
  }

  get(id: string): Device | undefined {
    return this.devices.get(id);
  }

  all(): Device[] {
    return [...this.devices.values()].filter((d) => d.connected);
  }

  /** Devices a person can join co-op with (keyboard halves and controllers). */
  joinable(): Device[] {
    return this.all().filter((d) => d.kind !== 'touch');
  }

  gamepadCount(): number {
    return this.all().filter((d) => d.kind === 'gamepad').length;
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
    jump: b(BTN.A),
    fire: b(BTN.B) || b(BTN.X),
    down: y > 0.5,
    pause: b(BTN.START),
    confirm: b(BTN.A) || b(BTN.START),
    back: b(BTN.B),
    prevDiff: b(BTN.LB),
    nextDiff: b(BTN.RB),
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

// State machine permainan. Transisi diperiksa agar konsisten dan tidak menggandakan skor/pesanan.

export const S = {
  MAIN_MENU: 'MAIN_MENU',
  LEVEL_SELECTION: 'LEVEL_SELECTION',
  CUSTOMER_ORDER: 'CUSTOMER_ORDER',
  SELECT_CONTAINER: 'SELECT_CONTAINER',
  SCOOP_ICE_CREAM: 'SCOOP_ICE_CREAM',
  ADD_TOPPING: 'ADD_TOPPING',
  ADD_SAUCE: 'ADD_SAUCE',
  ADD_DECORATION: 'ADD_DECORATION',
  SOFT_SERVE: 'SOFT_SERVE',
  SERVE_ORDER: 'SERVE_ORDER',
  ORDER_COMPLETE: 'ORDER_COMPLETE',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  GAME_COMPLETE: 'GAME_COMPLETE',
  PAUSED: 'PAUSED',
};

export const WORK_STATES = [
  S.SELECT_CONTAINER,
  S.SCOOP_ICE_CREAM,
  S.ADD_TOPPING,
  S.ADD_SAUCE,
  S.ADD_DECORATION,
  S.SOFT_SERVE,
  S.SERVE_ORDER,
];

const EXIT = [S.MAIN_MENU, S.LEVEL_SELECTION];

const ALLOWED = {
  [S.MAIN_MENU]: [S.LEVEL_SELECTION, S.CUSTOMER_ORDER],
  [S.LEVEL_SELECTION]: [S.MAIN_MENU, S.CUSTOMER_ORDER],
  [S.CUSTOMER_ORDER]: [...WORK_STATES, S.PAUSED, ...EXIT],
  [S.ORDER_COMPLETE]: [S.CUSTOMER_ORDER, S.LEVEL_COMPLETE, S.PAUSED, ...EXIT],
  [S.LEVEL_COMPLETE]: [S.GAME_COMPLETE, S.CUSTOMER_ORDER, ...EXIT],
  [S.GAME_COMPLETE]: [S.CUSTOMER_ORDER, ...EXIT],
  [S.PAUSED]: [S.CUSTOMER_ORDER, ...EXIT], // + kembali ke state sebelum pause
};
for (const st of WORK_STATES) {
  ALLOWED[st] = [...WORK_STATES.filter((x) => x !== st), S.PAUSED, ...EXIT];
}
ALLOWED[S.SERVE_ORDER].push(S.ORDER_COMPLETE);

export class GameState {
  constructor(initial = S.MAIN_MENU) {
    this.current = initial;
    this.previous = null;
    this.resumeTo = null;
    this.listeners = [];
  }

  is(...states) {
    return states.includes(this.current);
  }

  get isWorking() {
    return WORK_STATES.includes(this.current);
  }

  get isPlaying() {
    return (
      this.isWorking || this.current === S.CUSTOMER_ORDER || this.current === S.ORDER_COMPLETE
    );
  }

  can(to) {
    if (to === this.current) return false;
    if (this.current === S.PAUSED && to === this.resumeTo) return true;
    return (ALLOWED[this.current] || []).includes(to);
  }

  /** Pindah state. Mengembalikan false bila transisi tidak valid (diabaikan dengan aman). */
  go(to, payload) {
    if (!this.can(to)) return false;
    const from = this.current;
    if (to === S.PAUSED) this.resumeTo = from;
    this.previous = from;
    this.current = to;
    if (from === S.PAUSED && to !== S.PAUSED) this.resumeTo = null;
    for (const fn of this.listeners) fn(to, from, payload);
    return true;
  }

  pause() {
    return this.go(S.PAUSED);
  }

  resume() {
    if (this.current !== S.PAUSED || !this.resumeTo) return false;
    return this.go(this.resumeTo, { resumed: true });
  }

  onChange(fn) {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((f) => f !== fn);
    };
  }
}

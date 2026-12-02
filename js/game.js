/* ==========================================================================
   BENZOPOLY — engine + UI
   An unofficial, unaffiliated parody. Mercedes-Benz and Monopoly belong to
   their owners. This file is just a showroom, some engine parts, and a very
   long service history.
   ========================================================================== */
(function () {
  'use strict';

  const D = window.BENZ;
  const app = document.getElementById('app');
  const toastEl = document.getElementById('toast');
  const FAST = /(?:\?|&)fast=1/.test(window.location.search);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const rand = (n) => Math.floor(Math.random() * n);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');

  function defaultSeats() {
    const names = ['YOU', 'JOSEPH', 'THE MECHANIC', 'THE DEALER'];
    return names.map((name, i) => ({
      name: name,
      token: D.TOKENS[i].id,
      ai: i > 0
    }));
  }

  const state = {
    screen: 'setup',
    setup: { count: 4, seats: defaultSeats() },
    players: [],
    current: 0,
    phase: 'await-roll',
    busy: false,
    dice: [1, 1],
    rolling: false,
    doubles: 0,
    owned: {},
    houses: {},
    mortgaged: {},
    decks: {},
    log: [],
    lastCard: null,
    loanerFund: 0,
    modal: null,
    pending: null,
    buyResolve: null,
    cardResolve: null,
    over: null,
    round: 1,
    aiTimer: 0,
    aiToken: 0,
    sound: true
  };

  /* ------------------------------------------------------------------ */
  /*  Sound                                                              */
  /* ------------------------------------------------------------------ */
  const Sound = {
    ctx: null,
    init() {
      if (this.ctx) return;
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (err) { this.ctx = null; }
    },
    blip(freq, dur, type, vol) {
      if (!state.sound) return;
      this.init();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(vol == null ? 0.045 : vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur);
    },
    click() { this.blip(420, 0.05, 'square', 0.03); },
    dice() { this.blip(180 + rand(120), 0.08, 'triangle', 0.05); },
    cash() { this.blip(760, 0.09, 'sine', 0.05); setTimeout(() => this.blip(1040, 0.1, 'sine', 0.04), 70); },
    bad() { this.blip(150, 0.22, 'sawtooth', 0.05); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.16, 'triangle', 0.05), i * 90)); }
  };

  function toast(message, kind) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.className = 'toast is-show' + (kind ? ' toast--' + kind : '');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { toastEl.className = 'toast'; }, 2800);
  }

  function log(text, kind) {
    state.log.unshift({ text: text, kind: kind || 'info', turn: state.round });
    if (state.log.length > 80) state.log.pop();
  }

  /* ------------------------------------------------------------------ */
  /*  Cars as tiny SVG tokens                                            */
  /* ------------------------------------------------------------------ */
  const CAR_PATHS = {
    sedan: '<path d="M3 17 L5 12 L13 11 L19 6 L31 6 L37 11 L45 12 L45 17 Z"/><path class="glass" d="M21 8 L30 8 L34 11 L19 11 Z"/>',
    suv: '<path d="M3 17 L4 9 L11 8 L15 4 L34 4 L40 8 L45 10 L45 17 Z"/><path class="glass" d="M17 6 L32 6 L37 9 L16 9 Z"/>',
    box: '<path d="M3 17 L3 6 L11 5 L13 3 L35 3 L38 6 L45 7 L45 17 Z"/><path class="glass" d="M15 5 L33 5 L35 8 L14 8 Z"/><circle cx="7" cy="11" r="2.4" class="spare"/>',
    roadster: '<path d="M3 17 L5 12 L13 11 L20 8 L27 8 L33 12 L45 13 L45 17 Z"/><path class="glass" d="M20 9 L27 9 L30 12 L17 12 Z"/>',
    gullwing: '<path d="M3 17 L5 13 L12 12 L16 5 L20 5 L23 12 L25 12 L28 5 L32 5 L36 12 L45 13 L45 17 Z"/><path class="glass" d="M17 6 L19 6 L21 12 L15 12 Z"/><path class="glass" d="M29 6 L31 6 L35 12 L27 12 Z"/>',
    gt: '<path d="M3 17 L4 12 L17 11 L25 7 L36 8 L44 13 L45 17 Z"/><path class="glass" d="M26 9 L34 9 L39 12 L24 12 Z"/>',
    wagon: '<path d="M3 17 L3 8 L9 7 L12 4 L36 4 L41 8 L45 9 L45 17 Z"/><path class="glass" d="M14 6 L34 6 L38 9 L13 9 Z"/><path class="glass" d="M38 6 L41 9 L38 9 Z"/>',
    coupe: '<path d="M3 17 L5 12 L13 11 L20 8 L31 8 L38 11 L45 12 L45 17 Z"/><path class="glass" d="M20 9 L31 9 L35 12 L17 12 Z"/>',
    van: '<path d="M3 17 L3 6 L10 5 L12 3 L36 3 L40 5 L45 6 L45 17 Z"/><path class="glass" d="M14 6 L34 6 L38 9 L13 9 Z"/><circle cx="8" cy="11" r="2.4" class="spare"/><circle cx="40" cy="11" r="2.4" class="spare"/>',
    liftback: '<path d="M3 17 L5 12 L13 11 L20 8 L31 8 L38 11 L45 12 L45 17 Z"/><path class="glass" d="M20 9 L31 9 L35 12 L17 12 Z"/><path class="glass" d="M20 12 L31 12 L35 14 L17 14 Z"/>'
  };

  function carSVG(shape, color, cls) {
    const body = CAR_PATHS[shape] || CAR_PATHS.sedan;
    return '<svg class="car ' + (cls || '') + '" viewBox="0 0 48 24" aria-hidden="true">' +
      '<g fill="' + color + '" stroke="rgba(0,0,0,0.55)" stroke-width="1.1" stroke-linejoin="round">' + body + '</g>' +
      '<circle cx="12" cy="17.5" r="2.9" fill="#0b0b0d" stroke="' + color + '" stroke-width="1.1"/>' +
      '<circle cx="36" cy="17.5" r="2.9" fill="#0b0b0d" stroke="' + color + '" stroke-width="1.1"/>' +
      '</svg>';
  }

  function tokenChip(p, extra) {
    return '<span class="token-chip' + (extra ? ' ' + extra : '') + '" style="--pc:' + p.color + '" title="' +
      esc(p.name + ' · ' + p.token.year + ' ' + p.token.name + ' ' + p.token.chassis) + '">' +
      carSVG(p.token.shape, p.color) + '</span>';
  }

  /* ------------------------------------------------------------------ */
  /*  Small lookups                                                      */
  /* ------------------------------------------------------------------ */
  const tokenById = (id) => D.TOKENS.filter((t) => t.id === id)[0] || D.TOKENS[0];
  const current = () => state.players[state.current];
  const alivePlayers = () => state.players.filter((p) => !p.bankrupt);
  const groupProps = (group) => D.SPACES.map((s, i) => (s.group === group ? i : -1)).filter((i) => i >= 0);
  const playerProps = (p) => D.SPACES.map((s, i) => (state.owned[i] === p.id ? i : -1)).filter((i) => i >= 0);
  const countType = (p, type) => playerProps(p).filter((i) => D.SPACES[i].type === type).length;
  const ownsGroup = (p, group) => groupProps(group).every((i) => state.owned[i] === p.id);
  const netWorth = (p) => {
    let total = p.cash;
    playerProps(p).forEach((i) => {
      const s = D.SPACES[i];
      total += state.mortgaged[i] ? 0 : s.price;
      total += (state.houses[i] || 0) * (s.house || 0);
    });
    return total;
  };

  /* ------------------------------------------------------------------ */
  /*  Setup screen                                                       */
  /* ------------------------------------------------------------------ */
  function setupHTML() {
    const seats = state.setup.seats;
    const count = state.setup.count;
    const taken = {};
    seats.slice(0, count).forEach((s) => { taken[s.token] = true; });

    const seatRows = seats.slice(0, count).map((seat, i) => {
      const token = tokenById(seat.token);
      const options = D.TOKENS.map((t) => {
        const usedElsewhere = taken[t.id] && t.id !== seat.token;
        return '<option value="' + t.id + '"' + (t.id === seat.token ? ' selected' : '') +
          (usedElsewhere ? ' disabled' : '') + '>' + t.year + ' ' + t.name + ' · ' + t.chassis + '</option>';
      }).join('');
      return '<div class="seat" data-seat="' + i + '">' +
        '<div class="seat__no">0' + (i + 1) + '</div>' +
        '<div class="seat__preview" style="--pc:' + D.PLAYER_COLORS[i] + '">' + carSVG(token.shape, D.PLAYER_COLORS[i]) + '</div>' +
        '<div class="seat__fields">' +
          '<input class="input" data-name="' + i + '" maxlength="16" value="' + esc(seat.name) + '" aria-label="Player ' + (i + 1) + ' name">' +
          '<select class="select" data-token="' + i + '" aria-label="Player ' + (i + 1) + ' car">' + options + '</select>' +
          '<label class="switch"><input type="checkbox" data-ai="' + i + '"' + (seat.ai ? ' checked' : '') + '><span></span>' +
            '<b>' + (seat.ai ? 'BOT' : 'HUMAN') + '</b></label>' +
        '</div>' +
        '<p class="seat__blurb"><b>' + token.year + ' ' + token.name + ' ' + token.chassis + '</b><br>' +
          esc(token.blurb) + '<br><span class="good">+ ' + esc(token.good) + '</span><br><span class="bad">− ' + esc(token.bad) + '</span></p>' +
      '</div>';
    }).join('');

    return '<section class="setup">' +
      '<div class="setup__hero">' +
        '<p class="eyebrow">AN UNOFFICIAL PARODY OF A BOARD GAME YOU KNOW</p>' +
        '<h1 class="logo">BENZ<span>OPOLY</span></h1>' +
        '<p class="lede">Own the parts. Collect the rent. Inherit the service history.</p>' +
        '<div class="marquee">' + D.TOKENS.map((t, i) =>
          '<span class="marquee__item"><span class="marquee__car" style="--pc:' + D.PLAYER_COLORS[i % 4] + '">' +
          carSVG(t.shape, D.PLAYER_COLORS[i % 4]) + '</span><b>' + t.year + ' ' + t.name + '</b></span>').join('') + '</div>' +
        '<p class="tiny muted">A dealer floor full of engine parts. 2000–2016 models. Real issues. Fake money.</p>' +
      '</div>' +
      '<div class="panel setup__panel">' +
        '<div class="setup__head">' +
          '<div><h2>TAKE YOUR SEATS</h2><p class="tiny muted">Seat 1 is a human by default. Flip anyone to BOT.</p></div>' +
          '<div class="count-pick"><span>PLAYERS</span>' +
            [2, 3, 4].map((n) => '<button class="btn btn--chip' + (count === n ? ' is-on' : '') +
              '" data-action="seat-count" data-n="' + n + '">' + n + '</button>').join('') +
          '</div>' +
        '</div>' +
        '<div class="seat-list">' + seatRows + '</div>' +
        '<div class="setup__actions">' +
          '<button class="btn btn--gold btn--xl btn--block" data-action="start-game">START THE ENGINE →</button>' +
          '<button class="btn btn--ghost btn--block" data-action="rules">THE RULES</button>' +
        '</div>' +
        '<p class="disclaimer">Unofficial parody. Not affiliated with Mercedes-Benz, Daimler, or Hasbro. No real cars, money, or warranties.</p>' +
      '</div>' +
    '</section>';
  }

  /* ------------------------------------------------------------------ */
  /*  Game screen                                                        */
  /* ------------------------------------------------------------------ */
  function gameHTML() {
    return '<div class="topbar">' +
      '<div class="brand" data-action="rules"><span class="brand__star">' + starSVG() + '</span>' +
        'BENZ<span>OPOLY</span></div>' +
      '<div class="topbar__right">' +
        '<span class="topbar__round">ROUND ' + state.round + '</span>' +
        '<button class="icon-btn" data-action="sound" title="Sound">' + (state.sound ? '🔊' : '🔇') + '</button>' +
        '<button class="icon-btn" data-action="rules" title="Rules">?</button>' +
        '<button class="icon-btn" data-action="new-game" title="New game">↻</button>' +
      '</div>' +
    '</div>' +
    '<div class="game-layout">' +
      '<div class="board-wrap">' + boardHTML() + '</div>' +
      '<aside class="sidebar">' + sidebarHTML() + '</aside>' +
    '</div>' + buyPromptHTML() + modalHTML();
  }

  function starSVG() {
    return '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3 L23.4 16.2 L36 7.6 L27.4 20.2 L40 23.6 L26.8 27 L35.4 39.6 L22.8 31 L19.4 44 L16 31 L3.4 39.6 L12 27 L-1.2 23.6 L11.4 20.2 L2.8 7.6 L15.4 16.2 Z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
  }

  function tilePosition(i) {
    if (i <= 10) return { col: 11 - i, row: 11 };
    if (i <= 20) return { col: 1, row: 11 - (i - 10) };
    if (i <= 30) return { col: 1 + (i - 20), row: 1 };
    return { col: 11, row: 1 + (i - 30) };
  }

  function ownerOf(i) {
    const id = state.owned[i];
    return id == null ? null : state.players[id];
  }

  function boardHTML() {
    const tiles = D.SPACES.map((s, i) => tileHTML(s, i)).join('');
    return '<div class="board">' + tiles + centerHTML() + '</div>';
  }

  function tileHTML(s, i) {
    const pos = tilePosition(i);
    const group = s.group ? D.GROUPS[s.group] : { name: 'ZONE', color: '#8fa3b8', text: '#0b0e13' };
    const owner = ownerOf(i);
    const houses = state.houses[i] || 0;
    const mortgaged = !!state.mortgaged[i];
    const here = state.players.filter((p) => !p.bankrupt && p.pos === i);
    const cur = current();
    const isCurrent = cur && !cur.bankrupt && cur.pos === i;
    const classes = ['tile', 'tile--' + s.type];
    const isCorner = ['go', 'jail', 'free', 'gotojail'].indexOf(s.type) >= 0;
    if (group) classes.push('tile--group');
    if (owner) classes.push('is-owned');
    if (mortgaged) classes.push('is-mortgaged');
    if (isCurrent) classes.push('is-current');
    if (isCorner) classes.push('tile--corner');
    if (s.type === 'card') classes.push('tile--deck-' + s.deck);
    if (!isCorner) { const side = i < 10 ? 'bottom' : i < 20 ? 'left' : i < 30 ? 'top' : 'right'; classes.push('tile--s-' + side); }

    let body = '';
    if (s.type === 'prop' || s.type === 'network' || s.type === 'utility') {
      body += '<span class="tile__bar"></span>';
      body += '<span class="tile__name">' + esc(s.short) + '</span>';
      body += '<span class="tile__price">' + money(s.price) + '</span>';
    } else {
      body += '<span class="tile__icon">' + s.icon + '</span>';
      body += '<span class="tile__name">' + esc(s.short) + '</span>';
      if (s.type === 'tax') body += '<span class="tile__price">' + money(s.amount) + '</span>';
      if (s.type === 'card') body += '<span class="tile__price">' + (s.deck === 'mbissues' ? 'MB ISSUES' : 'MECHANIC') + '</span>';
    }
    if (owner) { body += '<span class="tile__owner" style="background:' + owner.color + '" title="' + esc(owner.name) + '"></span>'; }
    if (houses > 0) {
      body += '<span class="tile__houses">' + (houses === 5
        ? '<i class="deed-hotel">AMG</i>'
        : new Array(houses + 1).join('<i class="deed-house"></i>')) + '</span>';
    }
    if (mortgaged) body += '<span class="tile__mort">M</span>';
    if (here.length) { body += '<span class="tile__tokens">' + here.map((p) => tokenChip(p)).join('') + '</span>'; }
    return '<div class="' + classes.join(' ') + '" data-space="' + i + '" data-action="deed" data-i="' + i +
      '" style="grid-column:' + pos.col + ';grid-row:' + pos.row + ';' + (group ? '--group:' + group.color + ';' : '') +
      (owner ? '--owner:' + owner.color + ';' : '') + '">' + body + '</div>';
  }

  function dieHTML(n, rolling) {
    const layouts = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [0, 2], [2, 0], [2, 2]], 5: [[0, 0], [0, 2], [2, 0], [2, 2], [1, 1]], 6: [[0, 0], [0, 2], [2, 0], [2, 2], [1, 0], [1, 2]] };
    const on = layouts[n] || [];
    let pips = '';
    on.forEach(([r, c]) => { pips += '<span class="pip" style="grid-area:' + (r + 1) + ' / ' + (c + 1) + '"></span>'; });
    return '<div class="die' + (rolling ? ' is-rolling' : '') + '" aria-label="' + n + '">' + pips + '</div>';
  }

  function centerHTML() {
    const cur = current();
    const mbIssuesCount = (state.decks.mbissues || []).length;
    const mechanicCount = (state.decks.mechanic || []).length;
    const card = state.lastCard;
    return '<div class="board-center">' +
      '<div class="center__logo">' +
        '<span class="center__star">' + starSVG() + '</span>' +
        '<h2>BENZ<span>OPOLY</span></h2>' +
        '<p>OWN THE PARTS · INHERIT THE BILLS</p>' +
      '</div>' +
      '<div class="center__mid">' +
        '<div class="decks">' +
          '<div class="deck deck--mbissues"><span>⚠️</span><b>MB ISSUES</b><i>' + mbIssuesCount + ' LEFT</i></div>' +
          '<div class="deck deck--mechanic"><span>🔧</span><b>MECHANIC SPECIAL</b><i>' + mechanicCount + ' LEFT</i></div>' +
        '</div>' +
        '<div class="dice-box">' +
          '<div class="dice">' + dieHTML(state.dice[0], state.rolling) + dieHTML(state.dice[1], state.rolling) + '</div>' +
          '<p class="dice-total">' + (state.rolling ? 'ROLLING…' : (state.dice[0] + state.dice[1]) + ' TOTAL') + '</p>' +
          (cur ? '<p class="tiny muted">' + esc(cur.name) + (cur.ai ? ' · BOT' : ' · HUMAN') + '</p>' : '') +
        '</div>' +
      '</div>' +
      '<div class="card-slot' + (card ? ' has-card' : '') + '">' +
        (card
          ? '<span class="card-slot__tag ' + (card.tag === 'benefit' ? 'is-good' : 'is-bad') + '">' + (card.tag === 'benefit' ? 'BENEFIT' : 'ISSUE') + '</span>' +
            '<b>' + esc(card.title) + '</b><p>' + esc(card.text) + '</p>' +
            (card.applied ? '<span class="tiny muted">Applied. The service history is permanent.</span>' : '')
          : '<b>THE LOT IS OPEN</b><p>Buy the parts. Collect the rent. Try not to read the service history.</p>') +
      '</div>' +
      '<div class="center__log">' + state.log.slice(0, 10).map((entry) =>
        '<p class="logline logline--' + entry.kind + '"><span>' + logIcon(entry.kind) + '</span>' + esc(entry.text) + '</p>').join('') + '</div>' +
      '<div class="center__foot">' +
        '<span>🚘 LOANER FUND <b>' + money(state.loanerFund) + '</b></span>' +
        '<span>🎲 DOUBLES <b>' + state.doubles + '/3</b></span>' +
        '<span class="tiny muted">No real money. No real warranty.</span>' +
      '</div>' +
    '</div>';
  }

  function logIcon(kind) { return { good: '✅', bad: '⚠️', buy: '🔑', rent: '💸', info: '•', turn: '➜' }[kind] || '•'; }

  function sidebarHTML() {
    const cur = current();
    const cards = state.players.map((p, i) => playerCardHTML(p, i)).join('');
    return '<div class="sidebar__head">' +
      '<span class="eyebrow">THE LOT</span>' +
      '<h2>' + (cur ? esc(cur.name) + '’S TURN' : 'THE LOT IS QUIET') + '</h2>' +
      '<p class="tiny muted">' + phaseLabel() + '</p>' +
    '</div>' +
    '<div class="players">' + cards + '</div>' +
    '<div class="controls">' + controlsHTML() + '</div>' +
    '<div class="sidebar__foot">' +
      '<button class="btn btn--ghost btn--sm" data-action="rules">RULES</button>' +
      '<button class="btn btn--ghost btn--sm" data-action="new-game">NEW GAME</button>' +
    '</div>';
  }

  function phaseLabel() {
    if (state.over) return 'The lot is closed.';
    if (state.busy) return 'The dealer is doing dealer things…';
    const p = current();
    if (!p) return '';
    if (p.bankrupt) return 'Bankrupt. The keys are gone.';
    if (p.inJail) return 'Stuck in the SERVICE BAY.';
    if (state.phase === 'await-roll') return 'Roll the bones. Buy the part.';
    return 'End your turn when you are done pretending to be solvent.';
  }

  function playerCardHTML(p, i) {
    const props = playerProps(p);
    const cur = i === state.current && !state.over;
    const status = p.bankrupt ? 'BANKRUPT' : p.inJail ? 'SERVICE BAY' : (p.ai ? 'BOT' : 'HUMAN');
    return '<div class="pcard' + (cur ? ' is-current' : '') + (p.bankrupt ? ' is-bankrupt' : '') + '" style="--pc:' + p.color + '">' +
      '<div class="pcard__top">' +
        '<span class="pcard__avatar">' + carSVG(p.token.shape, p.color) + '</span>' +
        '<div class="pcard__id"><b>' + esc(p.name) + '</b><span>' + p.token.year + ' ' + p.token.name + ' ' + p.token.chassis + '</span></div>' +
        '<div class="pcard__cash">' + money(p.cash) + '<span>' + status + '</span></div>' +
      '</div>' +
      '<div class="pcard__meta"><span>NET ' + money(netWorth(p)) + '</span><span>' + props.length + ' PARTS</span>' +
        (p.getOut ? '<span>' + p.getOut + ' MASTER KEY' + (p.getOut > 1 ? 'S' : '') + '</span>' : '') + '</div>' +
      (props.length ? '<div class="pcard__props">' + props.map((idx) => {
        const s = D.SPACES[idx];
        const g = s.group ? D.GROUPS[s.group] : { color: s.type === 'network' ? '#9aa4b2' : '#33e1ff' };
        return '<span class="mini' + (state.mortgaged[idx] ? ' is-mort' : '') + '" style="--g:' + g.color + '"' +
          ' title="' + esc(s.name) + (state.mortgaged[idx] ? ' · on the shelf' : '') + '">' + esc(s.short) + '</span>';
      }).join('') + '</div>' : '<p class="pcard__empty">No parts. Yet.</p>') +
    '</div>';
  }

  function controlsHTML() {
    const p = current();
    if (!p) return '';
    if (state.over) { return '<button class="btn btn--gold btn--block" data-action="new-game">PLAY AGAIN</button>'; }
    if (p.bankrupt) { return '<button class="btn btn--ghost btn--block" data-action="end-turn">SKIP BANKRUPT PLAYER</button>'; }
    if (state.busy || state.modal) { return '<button class="btn btn--gold btn--block" disabled>' + (state.busy ? 'THE DEALER IS BUSY…' : 'FINISH THE PAPERWORK') + '</button>'; }
    if (p.ai) { return '<button class="btn btn--gold btn--block" disabled>' + esc(p.name) + ' IS THINKING…</button>' + '<p class="tiny muted center">The bot knows what it is doing. Probably.</p>'; }
    let html = '<div class="turn-actions">';
    if (state.phase === 'await-roll') {
      html += '<button class="btn btn--gold btn--xl btn--block" data-action="roll">' + (p.inJail ? 'ROLL FOR DOUBLES' : 'ROLL THE DICE') + '</button>';
      if (p.inJail) {
        html += '<div class="btn-row">' +
          '<button class="btn btn--ghost btn--sm" data-action="pay-jail">PAY ' + money(D.JAIL_FINE) + '</button>' +
          '<button class="btn btn--ghost btn--sm" data-action="use-pass"' + (p.getOut ? '' : ' disabled') + '>USE PASS' + (p.getOut ? ' (' + p.getOut + ')' : '') + '</button>' +
        '</div>';
      }
    } else { html += '<button class="btn btn--gold btn--block" data-action="end-turn">END TURN</button>'; }
    html += '<div class="btn-row">' +
      '<button class="btn btn--ghost btn--sm" data-action="manage">MANAGE GARAGE</button>' +
      '<button class="btn btn--ghost btn--sm" data-action="rules">RULES</button>' +
    '</div></div>';
    return html;
  }

  /* ==================================================================
     PART 2 — engine, turns, cards, modals, wiring
     ================================================================== */

  const range = (n) => Array.from({ length: n }, (_, i) => i);

  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  function render() {
    if (!app) return;
    app.innerHTML = state.screen === 'setup' ? setupHTML() : gameHTML();
    if (state.screen === 'game') scheduleAI();
  }

  function scheduleAI() {
    clearTimeout(state.aiTimer);
    const p = current();
    if (!p || !p.ai || p.bankrupt || state.over || state.busy || state.modal || state.pending) return;
    let fn = null;
    if (state.phase === 'await-roll') fn = doRoll;
    else if (state.phase === 'end') fn = () => { aiMaybeBuild(p); endTurn(); };
    if (!fn) return;
    state.aiTimer = setTimeout(() => { if (current() === p && !state.busy) fn(); }, FAST ? 30 : 620);
  }

  function newGame() {
    const seats = state.setup.seats.slice(0, state.setup.count);
    state.players = seats.map((s, i) => ({
      id: i, name: String(s.name || ('PLAYER ' + (i + 1))).toUpperCase().slice(0, 16),
      color: D.PLAYER_COLORS[i % D.PLAYER_COLORS.length],
      tokenId: s.token, token: tokenById(s.token), ai: !!s.ai,
      cash: D.START_CASH, pos: 0, inJail: false, jailTurns: 0, getOut: 0, bankrupt: false
    }));
    state.owned = {}; state.houses = {}; state.mortgaged = {};
    state.decks = {
      mechanic: shuffle(D.MECHANIC.map((c) => Object.assign({}, c))),
      mbissues: shuffle(D.MBISSUES.map((c) => Object.assign({}, c)))
    };
    state.current = 0; state.phase = 'await-roll'; state.busy = false; state.rolling = false;
    state.dice = [1, 1]; state.doubles = 0;
    state.log = []; state.lastCard = null;
    state.loanerFund = 0; state.modal = null; state.pending = null; state.over = null;
    state.round = 1;
    log('The lot is open. ' + state.players[0].name + ' goes first.', 'info');
  }

  function endTurn() {
    if (state.busy || state.modal || state.pending || state.over) return;
    state.doubles = 0;
    let guard = 0;
    do { state.current = (state.current + 1) % state.players.length; if (state.current === 0) state.round += 1; } while (state.players[state.current].bankrupt && guard++ < 20);
    state.phase = 'await-roll'; state.rolling = false;
    render();
  }

  async function doRoll() {
    const p = current();
    if (!p || p.bankrupt || state.busy || state.over) return;
    if (state.phase !== 'await-roll' || state.modal || state.pending) return;
    state.busy = true; state.rolling = true; render();
    Sound.init();
    const d1 = 1 + rand(6), d2 = 1 + rand(6);
    const spins = FAST ? 2 : 8;
    for (let k = 0; k < spins; k++) { state.dice = [1 + rand(6), 1 + rand(6)]; render(); Sound.dice(); await sleep(FAST ? 12 : 60); }
    state.dice = [d1, d2]; state.rolling = false; Sound.dice(); render();
    const total = d1 + d2;
    log(p.name + ' rolls ' + d1 + ' + ' + d2 + ' = ' + total, 'info');

    if (p.inJail) { await jailRoll(p, d1 === d2, total); state.busy = false; render(); return; }

    if (d1 === d2) {
      state.doubles++;
      if (state.doubles >= 3) {
        log(p.name + ' gets a third double and is FLAGGED into the SERVICE BAY.', 'bad');
        sendToJail(p); state.doubles = 0;
        state.phase = 'end'; state.busy = false; Sound.bad(); render(); return;
      }
    } else { state.doubles = 0; }

    await movePlayer(p, total);
    state.busy = false;
    state.phase = (d1 === d2 && !p.inJail && !state.over) ? 'await-roll' : 'end';
    render();
  }

  async function jailRoll(p, isDouble, total) {
    if (isDouble) {
      p.inJail = false; p.jailTurns = 0;
      log(p.name + ' rolls doubles and walks out of the SERVICE BAY.', 'good');
      state.phase = 'end';
      await movePlayer(p, total);
      return;
    }
    p.jailTurns++;
    if (p.jailTurns >= 3) {
      payTo(p, D.JAIL_FINE, null);
      p.inJail = false; p.jailTurns = 0;
      log(p.name + ' pays the ' + money(D.JAIL_FINE) + ' diagnostic and is released.', 'bad');
      state.phase = 'end';
      await movePlayer(p, total);
      return;
    }
    log(p.name + ' fails to roll doubles (' + p.jailTurns + '/3).', 'info');
    state.phase = 'end';
  }

  async function movePlayer(p, steps) {
    if (steps <= 0) { await resolveSpace(p, p.pos, {}); return; }
    const raw = p.pos + steps;
    if (raw >= 40) { p.cash += D.GO_CASH; log(p.name + ' passes DELIVERY DAY and collects ' + money(D.GO_CASH) + '.', 'good'); Sound.cash(); }
    p.pos = raw % 40;
    render();
    await sleep(FAST ? 0 : 260);
    await resolveSpace(p, p.pos, {});
  }

  async function jumpTo(p, target, opts) {
    opts = opts || {};
    const steps = (target - p.pos + 40) % 40;
    if (steps === 0) { render(); await resolveSpace(p, p.pos, opts); return; }
    const passed = p.pos + steps >= 40;
    p.pos = target;
    if (passed && opts.collectGo !== false) { p.cash += D.GO_CASH; log(p.name + ' collects ' + money(D.GO_CASH) + ' at DELIVERY DAY.', 'good'); Sound.cash(); }
    render();
    await sleep(FAST ? 0 : 300);
    await resolveSpace(p, target, opts);
  }

  function nearestType(pos, type) { for (let k = 1; k <= 40; k++) { const j = (pos + k) % 40; if (D.SPACES[j].type === type) return j; } return pos; }

  async function resolveSpace(p, i, opts) {
    const s = D.SPACES[i];
    if (!s) { render(); return; }
    if (s.type === 'prop' || s.type === 'network' || s.type === 'utility') {
      const ownerId = state.owned[i];
      if (ownerId == null) { await offerBuy(p, i); return; }
      if (ownerId === p.id) { log(p.name + ' lands on their own ' + s.short + '.', 'info'); render(); return; }
      if (state.mortgaged[i]) { log(s.short + ' is on the shelf. No rent.', 'info'); render(); return; }
      const owner = state.players[ownerId];
      const dmg = rentFor(i, p, state.dice[0] + state.dice[1], opts.mult || 1);
      if (dmg > 0) { log(p.name + ' pays ' + money(dmg) + ' to ' + owner.name + ' for ' + s.short + '.', 'rent'); payTo(p, dmg, owner); Sound.cash(); }
      render(); return;
    }
    if (s.type === 'tax') { log(p.name + ' pays ' + money(s.amount) + ' — ' + s.name + '.', 'bad'); payTo(p, s.amount, null); Sound.bad(); render(); return; }
    if (s.type === 'card') { await drawCard(p, s.deck); return; }
    if (s.type === 'free') {
      if (state.loanerFund > 0) { const pot = state.loanerFund; state.loanerFund = 0; p.cash += pot; log(p.name + ' collects the Loaner Fund: ' + money(pot) + '.', 'good'); Sound.cash(); }
      else log('The CUSTOMER LOUNGE. Free espresso, stale pastry, nothing happens.', 'info');
      render(); return;
    }
    if (s.type === 'gotojail') { log(p.name + ' is FLAGGED and sent to the SERVICE BAY.', 'bad'); sendToJail(p); Sound.bad(); render(); return; }
    render();
  }

  function rentFor(i, roller, diceTotal, mult) {
    const s = D.SPACES[i];
    const ownerId = state.owned[i];
    if (ownerId == null) return 0;
    const owner = state.players[ownerId];
    if (ownerId === roller.id) return 0;
    let r = 0;
    if (s.type === 'prop') {
      const h = state.houses[i] || 0;
      r = s.rent[h || 0];
      if (h === 0 && ownsGroup(owner, s.group)) r *= 2;
      return r * (mult || 1);
    }
    if (s.type === 'network') { const n = countType(owner, 'network'); return D.NETWORK_RENT[n || 0] * (mult || 1); }
    if (s.type === 'utility') { const n = countType(owner, 'utility'); const m = mult || (n >= 2 ? 10 : 4); return diceTotal * m; }
    return 0;
  }

  function payTo(p, amount, toPlayer) {
    amount = Math.max(0, Math.round(amount));
    p.cash -= amount;
    if (toPlayer) toPlayer.cash += amount; else state.loanerFund += amount;
    if (p.cash < 0) liquidate(p);
    if (p.cash < 0) bankrupt(p, toPlayer);
  }

  function liquidate(p) {
    let guard = 0;
    while (p.cash < 0 && guard++ < 300) {
      const props = playerProps(p).sort((a, b) => (state.houses[b] || 0) - (state.houses[a] || 0));
      const withHouse = props.filter((i) => (state.houses[i] || 0) > 0);
      if (withHouse.length) { const i = withHouse[0]; state.houses[i] = (state.houses[i] || 0) - 1; p.cash += Math.floor((D.SPACES[i].house || 0) / 2); log(p.name + ' sells an OEM upgrade on ' + D.SPACES[i].short + ' to cover the bill.', 'bad'); continue; }
      const free = props.filter((i) => !state.mortgaged[i]);
      if (free.length) { const i = free[0]; state.mortgaged[i] = 1; p.cash += Math.floor(D.SPACES[i].price / 2); log(p.name + ' puts ' + D.SPACES[i].short + ' on the shelf (mortgaged) for cash.', 'bad'); continue; }
      break;
    }
  }

  function bankrupt(p, creditor) {
    p.bankrupt = true; p.cash = 0;
    playerProps(p).forEach((i) => {
      state.houses[i] = 0;
      if (creditor && !creditor.bankrupt) { state.owned[i] = creditor.id; state.mortgaged[i] = 0; }
      else { delete state.owned[i]; delete state.mortgaged[i]; }
    });
    log(p.name + ' is bankrupt. ' + (creditor ? creditor.name + ' takes the keys.' : 'The bank takes the keys.'), 'bad');
    Sound.bad();
    checkWin();
  }

  function checkWin() {
    const alive = state.players.filter((p) => !p.bankrupt);
    if (alive.length <= 1 && state.players.length > 1) {
      state.over = alive[0] || null;
      state.phase = 'end'; state.busy = false;
      state.modal = { type: 'over' };
      log(state.over ? state.over.name + ' owns the lot.' : 'Everyone is bankrupt. The house wins.', 'good');
      Sound.win();
    }
  }

  async function offerBuy(p, i) {
    const s = D.SPACES[i];
    if (p.cash < s.price) { log(p.name + ' cannot afford ' + s.short + '.', 'bad'); render(); return; }
    if (p.ai) {
      if (aiWantsBuy(p, i)) buyProperty(p, i); else log(p.name + ' passes on ' + s.short + '.', 'info');
      render(); await sleep(FAST ? 10 : 320); return;
    }
    state.pending = { type: 'buy', index: i, resolve: null };
    render();
    const ok = await new Promise((res) => { state.pending.resolve = res; });
    state.pending = null;
    if (ok) buyProperty(p, i); else log(p.name + ' passes on ' + s.short + '.', 'info');
    render();
  }

  function buyProperty(p, i) {
    const s = D.SPACES[i];
    p.cash -= s.price; state.owned[i] = p.id;
    log(p.name + ' buys ' + s.short + ' for ' + money(s.price) + '.', 'buy');
    Sound.cash();
    if (s.type === 'prop') log(p.name + ' owns the whole ' + D.GROUPS[s.group].name + ' system. Rent doubles.', 'good');
  }

  async function drawCard(p, deckName) {
    const deck = state.decks[deckName];
    if (!deck || !deck.length) { render(); return; }
    const card = deck.shift(); deck.push(card);
    state.lastCard = card;
    log(p.name + ' draws ' + (deckName === 'mechanic' ? 'a MECHANIC SPECIAL' : 'an MB ISSUE') + ': ' + card.title, card.tag === 'benefit' ? 'good' : 'bad');
    if (card.tag === 'benefit') Sound.cash(); else Sound.bad();
    render();
    await sleep(FAST ? 20 : 900);
    await applyCard(p, card);
    render();
  }

  async function applyCard(p, card) {
    const e = card.effect || {};
    switch (e.type) {
      case 'money': payTo(p, e.amount, null); break;
      case 'move': await jumpTo(p, e.to, { collectGo: true }); break;
      case 'moveBy': p.pos = (p.pos + e.steps + 40) % 40; render(); await sleep(FAST ? 0 : 220); await resolveSpace(p, p.pos, {}); break;
      case 'nearestNetwork': await jumpTo(p, nearestType(p.pos, 'network'), { mult: 2, collectGo: true }); break;
      case 'nearestUtility': await jumpTo(p, nearestType(p.pos, 'utility'), { mult: 10, collectGo: true }); break;
      case 'jail': sendToJail(p); break;
      case 'getOut': p.getOut++; log(p.name + ' keeps a MASTER KEY.', 'good'); break;
      case 'collectEach': { let got = 0; let guard = 0; state.players.forEach((o) => { if (o !== p && !o.bankrupt && guard++ < 20) { payTo(o, e.amount, p); got += e.amount; } }); log(p.name + ' collects ' + money(got) + ' from the table.', 'good'); break; }
      case 'payEach': { let paid = 0; let guard = 0; state.players.forEach((o) => { if (o !== p && !o.bankrupt && guard++ < 20) { payTo(p, e.amount, o); paid += e.amount; } }); log(p.name + ' pays ' + money(paid) + ' to the table.', 'bad'); break; }
      case 'repairs': { const c = countBuildings(p); const bill = c.houses * (e.perHouse || 0) + c.hotels * (e.perHotel || 0); if (bill > 0) { log(p.name + ' pays ' + money(bill) + ' in come-backs.', 'bad'); payTo(p, bill, null); } else log('No upgrades to fix. For once.', 'info'); break; }
    }
  }

  function countBuildings(p) { let houses = 0, hotels = 0; playerProps(p).forEach((i) => { const h = state.houses[i] || 0; if (h >= 5) hotels++; else houses += h; }); return { houses, hotels }; }

  function sendToJail(p) { p.pos = D.JAIL_INDEX; p.inJail = true; p.jailTurns = 0; }

  function canBuild(p, i) {
    const s = D.SPACES[i];
    if (!s || s.type !== 'prop') return false;
    if (!ownsGroup(p, s.group)) return false;
    const gp = groupProps(s.group);
    if (gp.some((j) => state.mortgaged[j])) return false;
    const h = state.houses[i] || 0;
    if (h >= 5) return false;
    const min = Math.min.apply(null, gp.map((j) => state.houses[j] || 0));
    if (h !== min) return false;
    return p.cash >= s.house;
  }

  function canSellHouse(p, i) {
    const s = D.SPACES[i];
    if (!s || s.type !== 'prop') return false;
    const h = state.houses[i] || 0;
    if (h <= 0) return false;
    const gp = groupProps(s.group);
    const max = Math.max.apply(null, gp.map((j) => state.houses[j] || 0));
    return h === max;
  }

  function canMortgage(p, i) {
    const s = D.SPACES[i];
    if (!s || !s.price) return false;
    if (state.mortgaged[i]) return false;
    if (s.type === 'prop') { const gp = groupProps(s.group); if (gp.some((j) => (state.houses[j] || 0) > 0)) return false; }
    return true;
  }

  function tryBuild(i) { const p = current(); if (!p || state.busy) return; const s = D.SPACES[i]; if (!canBuild(p, i)) { toast('You cannot build there yet.', 'bad'); return; } p.cash -= s.house; state.houses[i] = (state.houses[i] || 0) + 1; log(p.name + ' installs an OEM upgrade on ' + s.short + ' (' + money(s.house) + ').', 'buy'); Sound.cash(); render(); }
  function trySellHouse(i) { const p = current(); if (!p || state.busy) return; const s = D.SPACES[i]; if (!canSellHouse(p, i)) { toast('You cannot sell half a group.', 'bad'); return; } state.houses[i] -= 1; const back = Math.floor((s.house || 0) / 2); p.cash += back; log(p.name + ' sells an OEM upgrade on ' + s.short + ' for ' + money(back) + '.', 'buy'); Sound.cash(); render(); }
  function tryMortgage(i) { const p = current(); if (!p || state.busy) return; if (!canMortgage(p, i)) { toast('This part cannot go on the shelf.', 'bad'); return; } state.mortgaged[i] = 1; p.cash += Math.floor(D.SPACES[i].price / 2); log(p.name + ' puts ' + D.SPACES[i].short + ' on the shelf (mortgaged).', 'bad'); Sound.cash(); render(); }
  function tryUnmortgage(i) { const p = current(); if (!p || state.busy) return; const s = D.SPACES[i]; if (!state.mortgaged[i]) return; const cost = Math.ceil(s.price * 0.55); if (p.cash < cost) { toast('Not enough cash to bring it back from the shelf.', 'bad'); return; } p.cash -= cost; delete state.mortgaged[i]; log(p.name + ' brings ' + s.short + ' off the shelf.', 'good'); Sound.cash(); render(); }

  function aiWantsBuy(p, i) {
    const s = D.SPACES[i];
    if (p.cash - s.price < 120) return false;
    if (s.type === 'prop') {
      const gp = groupProps(s.group);
      const mine = gp.filter((j) => state.owned[j] === p.id).length;
      const others = gp.filter((j) => state.owned[j] != null && state.owned[j] !== p.id).length;
      if (mine > 0) return true;
      if (others === 0) return true;
      if (s.price <= 200) return true;
      return p.cash - s.price > 500;
    }
    return p.cash - s.price > 250;
  }

  function aiMaybeBuild(p) {
    let guard = 0;
    while (guard++ < 6) {
      const opts = playerProps(p).filter((i) => canBuild(p, i) && p.cash - (D.SPACES[i].house || 0) > 200);
      if (!opts.length) break;
      opts.sort((a, b) => (D.SPACES[a].house || 0) - (D.SPACES[b].house || 0));
      const i = opts[0];
      p.cash -= D.SPACES[i].house || 0; state.houses[i] = (state.houses[i] || 0) + 1;
      log(p.name + ' installs an OEM upgrade on ' + D.SPACES[i].short + '.', 'buy');
    }
  }

  function resolveBuy(ok) { if (!state.pending || !state.pending.resolve) return; const r = state.pending.resolve; state.pending.resolve = null; r(ok); }

  function payJail() { const p = current(); if (!p || state.busy || !p.inJail) return; if (p.cash < D.JAIL_FINE) { toast('Not enough cash to buy your way out.', 'bad'); return; } payTo(p, D.JAIL_FINE, null); p.inJail = false; p.jailTurns = 0; log(p.name + ' pays the ' + money(D.JAIL_FINE) + ' diagnostic and is released.', 'bad'); render(); }

  function usePass() { const p = current(); if (!p || state.busy) return; if (!p.getOut) { toast('No MASTER KEY.', 'bad'); return; } p.getOut--; p.inJail = false; p.jailTurns = 0; log(p.name + ' uses a MASTER KEY.', 'good'); render(); }

  function ladderHTML(s) {
    let html = '<div style="display:grid;grid-template-columns:76px 1fr;gap:3px 8px;font-size:0.78rem;align-items:center;margin-top:6px;">';
    ['BASE', 'OEM I', 'OEM II', 'OEM III', 'OEM IV', 'AMEG BUILD'].forEach((label, h) => { html += '<span>' + label + '</span><b>' + money(s.rent[h] || 0) + '</b>'; });
    return html + '</div>';
  }

  function deedHTML(i) {
    const s = D.SPACES[i];
    let html = '';
    if (s.type === 'prop') {
      html += '<h3>' + esc(s.short) + '</h3>';
      html += '<div class="modal__row"><span>System</span><b>' + esc(D.GROUPS[s.group].name) + '</b></div>';
      html += '<div class="modal__row"><span>Part No.</span><b>' + esc(s.part || '—') + '</b></div>';
      html += '<div class="modal__row"><span>Cost</span><b>' + money(s.price) + '</b></div>';
      html += '<div class="modal__row"><span>Benefit</span><p>' + esc(s.benefit) + '</p></div>';
      html += '<div class="modal__row"><span>Issue</span><p>' + esc(s.issue) + '</p></div>';
      html += '<div class="modal__row"><span>OEM Upgrade</span><b>' + money(s.house) + '</b></div>';
      html += '<div class="modal__row"><span>AMEG Build</span><b>' + money(s.house) + '</b></div>';
      html += '<div class="modal__row"><span>On the Shelf (mortgage)</span><b>' + money(Math.floor(s.price / 2)) + '</b></div>';
      html += '<div class="modal__row"><span>Rent at AMEX Build</span><b>' + money(s.rent[5] || 0) + '</b></div>';
      html += '<div style="margin-top:8px">' + ladderHTML(s) + '</div>';
    } else if (s.type === 'network') {
      html = '<h3>' + esc(s.short) + '</h3>';
      html += '<div class="modal__row"><span>Rent at 4 zones</span><b>' + money(D.NETWORK_RENT[3] || 0) + '</b></div>';
      html += '<div class="modal__row"><span>Rent at 5 zones</span><b>' + money(D.NETWORK_RENT[4] || 0) + '</b></div>';
    } else if (s.type === 'utility') {
      html = '<h3>' + esc(s.short) + '</h3>';
      html += '<div class="modal__row"><span>Rent, one zone</span><b>4× the dice</b></div>';
      html += '<div class="modal__row"><span>Rent, two zones</span><b>10× the dice</b></div>';
    } else {
      html = '<h3>' + esc(s.short) + '</h3><p class="tiny muted">' + esc(s.text || '') + '</p>';
    }
    return html;
  }

  function manageHTML() {
    const p = current();
    let html = '<h3>BUILD YOUR GARAGE</h3>';
    const props = playerProps(p).sort((a, b) => D.SPACES[a].price - D.SPACES[b].price);
    if (!props.length) { html += '<p class="tiny muted">No parts yet. Land somewhere. Buy something.</p>'; return html; }
    props.forEach((i) => {
      const s = D.SPACES[i];
      html += '<div class="modal__row" style="align-items:center">' +
        '<span>' + esc(s.short) + '</span>' +
        '<span>' + money(s.price) + '</span>' +
        '<span class="mini" style="--g:' + (s.group ? D.GROUPS[s.group].color : '#8fa3b8') + '">' + (state.mortgaged[i] ? 'ON SHELF' : 'OWNED') + '</span>' +
        '</div>';
      if (s.type === 'prop') {
        html += '<div class="btn-row">';
        if (canBuild(p, i)) html += '<button class="btn btn--gold btn--sm" data-action="build" data-i="' + i + '">BUILD ' + money(s.house) + '</button>';
        if ((state.houses[i] || 0) > 0 && canSellHouse(p, i)) html += '<button class="btn btn--ghost btn--sm" data-action="sell-house" data-i="' + i + '">SELL</button>';
        if (canMortgage(p, i)) html += '<button class="btn btn--ghost btn--sm" data-action="mortgage" data-i="' + i + '">ON SHELF</button>';
        if (state.mortgaged[i]) html += '<button class="btn btn--ghost btn--sm" data-action="unmortgage" data-i="' + i + '">BRING BACK</button>';
        html += '</div>';
      }
    });
    return html;
  }

  function overHTML() {
    const p = state.over;
    let html = '<h3>THE LOT IS CLOSED</h3><p class="tiny muted">Last solvent player wins the keys.</p>';
    if (p) { html += '<div class="modal__row"><span>Owner of the lot</span><b>' + esc(p.name) + '</b></div>'; html += '<div class="modal__row"><span>Net worth</span><b>' + money(netWorth(p)) + '</b></div>'; }
    return html;
  }

  function modalHTML() {
    if (!state.modal) return '';
    let inner = '';
    if (state.modal.type === 'rules') inner = '<h3>THE RULES</h3>' + D.RULES.map((r) => '<p class="tiny muted" style="margin:0 0 8px;line-height:1.55">' + esc(r) + '</p>').join('');
    else if (state.modal.type === 'deed') inner = deedHTML(state.modal.index);
    else if (state.modal.type === 'manage') inner = manageHTML();
    else inner = overHTML();
    const over = state.modal.type === 'over';
    let footer = '<button class="btn btn--ghost btn--block" data-action="close">' + (over ? 'GIVE UP THE KEYS' : 'CLOSE') + '</button>';
    if (over) footer = '<button class="btn btn--gold btn--block" data-action="new-game">PLAY AGAIN</button>';
    return '<div class="overlay" data-action="close-modal"><div class="modal">' + '<button class="modal__x" data-action="close" aria-label="Close">✕</button>' + inner + footer + '</div></div>';
  }

  function buyPromptHTML() {
    if (!state.pending || state.pending.type !== 'buy') return '';
    const s = D.SPACES[state.pending.index];
    return '<div class="overlay overlay--soft"><div class="buycard">' +
      '<span class="buycard__part">Engine Part Found</span>' +
      '<h3>' + esc(s.short) + '</h3>' +
      '<div class="modal__row"><span>Part No.</span><b>' + esc(s.part || '—') + '</b></div>' +
      '<div class="modal__row"><span>Cost</span><b>' + money(s.price) + '</b></div>' +
      '<div class="modal__row"><span>Benefit</span><p>' + esc(s.benefit) + '</p></div>' +
      '<div class="modal__row"><span>Issue</span><p>' + esc(s.issue) + '</p></div>' +
      '<div class="modal__row"><span>AMEG Build rent</span><b>' + money(s.rent[5] || 0) + '</b></div>' +
      '<div class="btn-row"><button class="btn btn--gold" data-action="buy-yes">BUY FOR ' + money(s.price) + '</button><button class="btn btn--ghost" data-action="buy-no">PASS</button></div>' +
      '</div></div>';
  }

  /* ---------------- input / output ---------------- */
  function onInput(e) {
    const t = e.target;
    if (t.dataset.name != null) { state.setup.seats[Number(t.dataset.name)].name = t.value; return; }
    if (t.dataset.token != null) { state.setup.seats[Number(t.dataset.token)].token = t.value; render(); return; }
    if (t.dataset.ai != null) { state.setup.seats[Number(t.dataset.ai)].ai = t.checked; render(); return; }
  }

  function handleAction(action, idx, el) {
    switch (action) {
      case 'seat-count': state.setup.count = Number(el.dataset.n); render(); break;
      case 'start-game': newGame(); state.screen = 'game'; render(); break;
      case 'new-game': state.screen = 'setup'; state.modal = null; state.pending = null; state.over = null; state.players = []; render(); break;
      case 'rules': state.modal = { type: 'rules' }; render(); break;
      case 'close-modal': state.modal = null; render(); break;
      case 'close': state.modal = null; render(); break;
      case 'sound': state.sound = !state.sound; render(); break;
      case 'roll': doRoll(); break;
      case 'end-turn': endTurn(); break;
      case 'pay-jail': payJail(); break;
      case 'use-pass': usePass(); break;
      case 'manage': state.modal = { type: 'manage' }; render(); break;
      case 'buy-yes': resolveBuy(true); break;
      case 'buy-no': resolveBuy(false); break;
      case 'build': tryBuild(idx); break;
      case 'sell-house': trySellHouse(idx); break;
      case 'mortgage': tryMortgage(idx); break;
      case 'unmortgage': tryUnmortgage(idx); break;
      case 'deed': state.modal = { type: 'deed', index: idx }; render(); break;
    }
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action;
    if (action === 'close') { handleAction('close', null, el); return; }
    if (action === 'close-modal') {
      if (e.target.closest('.modal')) return;
      handleAction('close-modal', null, el); return;
    }
    Sound.click();
    handleAction(action, el.dataset.i == null ? null : Number(el.dataset.i), el);
  });
  document.addEventListener('input', onInput);
  document.addEventListener('change', onInput);
  render();
  if (/[?&]autostart=1/.test(window.location.search)) {
    setTimeout(() => {
      const el = document.querySelector('[data-action="start-game"]');
      if (el) el.click();
    }, 500);
  }
  if (/[?&]bot=1/.test(window.location.search)) { state.setup.seats.forEach((s, i) => { s.ai = true; s.name = 'BOT ' + (i + 2); }); }
})();
import {
  ALL_COLORS,
  getPawnRenderCoord,
  isCharkhaCoord,
  PLAYER_PATHS,
} from '../constants/boardData';

const TOTAL_STEPS = 84;
const COWRIE_MOUTH_UP_PROB = 0.44;

const TEAM_PARTNER = {
  red: 'yellow',
  yellow: 'red',
  green: 'blue',
  blue: 'green',
};

const TEAM_NAMES = {
  red: 'Suryavanshi (Red & Yellow)',
  yellow: 'Suryavanshi (Red & Yellow)',
  green: 'Chandravanshi (Green & Blue)',
  blue: 'Chandravanshi (Green & Blue)',
};

function uid(len = 8) {
  return Math.random().toString(36).slice(2, 2 + len);
}

function makeEvent(kind, message, color = null) {
  return {
    id: uid(8),
    timestamp: Date.now() / 1000,
    kind,
    color,
    message,
  };
}

function appendEvent(state, kind, message, color = null) {
  state.events = [...state.events.slice(-59), makeEvent(kind, message, color)];
}

function createPawns(color) {
  return [0, 1, 2, 3].map((idx) => ({
    id: `${color}-${idx}`,
    color,
    index: idx,
    progress: 0,
    coord: getPawnRenderCoord(color, idx, 0),
  }));
}

function getGridCoord(color, progress) {
  if (progress >= 1 && progress <= 83) {
    return PLAYER_PATHS[color][progress - 1];
  }
  return null;
}

function scoreCowries(shells) {
  const up = shells.filter(Boolean).length;
  if (shells.length === 6) {
    const map = {
      0: [25, 'Pachisi! (25)', true],
      1: [10, 'Dasa! (10)', true],
      2: [2, 'Do (2)', false],
      3: [3, 'Teen (3)', false],
      4: [4, 'Chaar (4)', false],
      5: [5, 'Paanch (5)', false],
      6: [6, 'Chhah! (6)', true],
    };
    return map[up];
  }
  const map = {
    0: [7, 'Saat! (7)', true],
    1: [10, 'Dasa! (10)', true],
    2: [2, 'Do (2)', false],
    3: [3, 'Teen (3)', false],
    4: [4, 'Chaar (4)', false],
    5: [25, 'Pachisi! (25)', true],
    6: [30, 'Tees! (30)', true],
    7: [12, 'Baara! (12)', true],
  };
  return map[up];
}

function areTeammates(state, c1, c2) {
  if (c1 === c2) return true;
  if (state.rules.team_mode === 'teams' && Object.keys(state.players).length === 4) {
    return TEAM_PARTNER[c1] === c2;
  }
  return false;
}

function getControllableColor(state, actorColor) {
  const actor = state.players[actorColor];
  if (actor.finished_count < 4) return actorColor;
  if (state.rules.team_mode === 'teams' && Object.keys(state.players).length === 4) {
    const partner = TEAM_PARTNER[actorColor];
    if (state.players[partner].finished_count < 4) return partner;
  }
  return actorColor;
}

function findCapturable(state, moverColor, destCoord) {
  if (!destCoord || isCharkhaCoord(destCoord[0], destCoord[1])) return [];
  const byColor = {};
  for (const [color, player] of Object.entries(state.players)) {
    if (areTeammates(state, moverColor, color)) continue;
    for (const pawn of player.pawns) {
      if (pawn.progress >= 1 && pawn.progress <= 83) {
        const pc = getGridCoord(color, pawn.progress);
        if (pc && pc[0] === destCoord[0] && pc[1] === destCoord[1]) {
          byColor[color] = byColor[color] || [];
          byColor[color].push(pawn);
        }
      }
    }
  }
  const res = [];
  for (const oppPawns of Object.values(byColor)) {
    if (state.rules.jodi_protection && oppPawns.length >= 2) continue;
    res.push(...oppPawns);
  }
  return res;
}

function computeValidMoves(state, actorColor) {
  if (state.phase !== 'playing' || state.turn_phase !== 'move') return [];
  const targetColor = getControllableColor(state, actorColor);
  const player = state.players[targetColor];
  const allAtStart = player.pawns.every((p) => p.progress === 0);
  const options = [];

  for (const t of state.pending_throws) {
    if (t.used) continue;
    for (const pawn of player.pawns) {
      if (pawn.progress >= TOTAL_STEPS) continue;
      let toProgress;
      if (pawn.progress === 0) {
        const canEnter = t.is_grace || (state.rules.first_piece_free && allAtStart);
        if (!canEnter) continue;
        toProgress = t.value;
      } else {
        toProgress = pawn.progress + t.value;
      }
      if (toProgress > TOTAL_STEPS) continue;

      const willFinish = toProgress === TOTAL_STEPS;
      const destCoord = getGridCoord(targetColor, toProgress);
      const capturable = destCoord ? findCapturable(state, targetColor, destCoord) : [];
      const safe =
        willFinish ||
        (destCoord ? isCharkhaCoord(destCoord[0], destCoord[1]) : false) ||
        toProgress >= 77;

      options.push({
        pawn_id: pawn.id,
        throw_id: t.throw_id,
        from_progress: pawn.progress,
        to_progress: toProgress,
        will_capture: capturable.map((p) => p.id),
        will_finish: willFinish,
        is_safe_landing: safe,
      });
    }
  }
  return options;
}

function advanceTurn(state) {
  state.pending_throws = [];
  state.valid_moves = [];
  state.consecutive_grace_count = 0;
  state.bonus_throws_remaining = 0;
  state.turn_phase = 'throw';
  state.turn_number += 1;

  const n = state.turn_order.length;
  for (let i = 0; i < n; i++) {
    state.current_turn_index = (state.current_turn_index + 1) % n;
    const nextColor = state.turn_order[state.current_turn_index];
    const nextP = state.players[nextColor];
    if (nextP.finished_count < 4) return;
    if (state.rules.team_mode === 'teams' && n === 4) {
      if (state.players[TEAM_PARTNER[nextColor]].finished_count < 4) return;
    }
  }
}

export function createLocalOfflineState(payload) {
  const ordered = [...payload.seats].sort(
    (a, b) => ALL_COLORS.indexOf(a.color) - ALL_COLORS.indexOf(b.color)
  );
  const players = {};
  const turn_order = [];

  ordered.forEach((seat, idx) => {
    players[seat.color] = {
      player_id: `local-${seat.color}`,
      color: seat.color,
      name: seat.name,
      avatar: seat.avatar,
      is_ai: seat.is_ai,
      is_host: idx === 0,
      connected: true,
      seat_order: idx,
      pawns: createPawns(seat.color),
      finished_count: 0,
      captures_made: 0,
    };
    turn_order.push(seat.color);
  });

  const rules = {
    cowrie_count: payload.rules?.cowrie_count ?? 6,
    first_piece_free: payload.rules?.first_piece_free ?? true,
    team_mode:
      payload.rules?.team_mode === 'teams' && ordered.length === 4 ? 'teams' : 'ffa',
    max_consecutive_grace: 3,
    jodi_protection: true,
  };

  const state = {
    room_id: 'LOCAL',
    mode: 'offline',
    phase: 'playing',
    rules,
    players,
    turn_order,
    current_turn_index: 0,
    turn_phase: 'throw',
    pending_throws: [],
    last_throw: null,
    consecutive_grace_count: 0,
    bonus_throws_remaining: 0,
    valid_moves: [],
    winner_color: null,
    winner_team: null,
    turn_number: 1,
    events: [],
  };
  const first = players[turn_order[0]];
  appendEvent(state, 'info', `Game started! ${first.name}'s turn to throw cowries.`, first.color);
  return { state, playerId: first.player_id };
}

export function localPerformThrow(prevState) {
  const state = structuredClone(prevState);
  const actorColor = state.turn_order[state.current_turn_index];
  const current = state.players[actorColor];
  if (state.bonus_throws_remaining > 0) state.bonus_throws_remaining -= 1;

  const shells = Array.from(
    { length: state.rules.cowrie_count },
    () => Math.random() < COWRIE_MOUTH_UP_PROB
  );
  const [value, label, is_grace] = scoreCowries(shells);
  const res = {
    throw_id: uid(8),
    shells,
    mouth_up_count: shells.filter(Boolean).length,
    value,
    label,
    is_grace,
    used: false,
  };
  state.last_throw = res;
  state.pending_throws.push(res);

  if (is_grace) {
    state.consecutive_grace_count += 1;
    if (state.consecutive_grace_count < state.rules.max_consecutive_grace) {
      state.bonus_throws_remaining += 1;
      appendEvent(state, 'grace', `${current.name} threw ${label} — Grace! Throw again!`, actorColor);
      return { state, throwRes: res, actorColor };
    }
    appendEvent(state, 'throw', `${current.name} threw ${label} (max grace streak reached).`, actorColor);
  } else {
    appendEvent(state, 'throw', `${current.name} threw ${label}.`, actorColor);
  }

  if (state.bonus_throws_remaining > 0) {
    return { state, throwRes: res, actorColor };
  }

  state.turn_phase = 'move';
  state.valid_moves = computeValidMoves(state, actorColor);
  if (state.valid_moves.length === 0) {
    appendEvent(state, 'info', `No valid moves for ${current.name}. Turn passes.`, actorColor);
    advanceTurn(state);
  }
  return { state, throwRes: res, actorColor };
}

export function localApplyMove(prevState, pawnId, throwId) {
  const state = structuredClone(prevState);
  const actorColor = state.turn_order[state.current_turn_index];
  const current = state.players[actorColor];
  const chosen = state.valid_moves.find((m) => m.pawn_id === pawnId && m.throw_id === throwId);
  if (!chosen) return { state, moveRes: null, actorColor };

  const tObj = state.pending_throws.find((t) => t.throw_id === throwId);
  if (tObj) tObj.used = true;

  const targetColor = getControllableColor(state, actorColor);
  const targetPlayer = state.players[targetColor];
  const pawn = targetPlayer.pawns.find((p) => p.id === pawnId);
  pawn.progress = chosen.to_progress;
  pawn.coord = getPawnRenderCoord(targetColor, pawn.index, pawn.progress);

  if (chosen.will_capture.length > 0) {
    const names = [];
    for (const cid of chosen.will_capture) {
      const [cc, idxStr] = cid.split('-');
      const idx = parseInt(idxStr, 10);
      const opp = state.players[cc].pawns[idx];
      opp.progress = 0;
      opp.coord = getPawnRenderCoord(cc, opp.index, 0);
      names.push(state.players[cc].name);
    }
    current.captures_made += chosen.will_capture.length;
    state.bonus_throws_remaining += 1;
    appendEvent(state, 'capture', `${current.name} captured ${[...new Set(names)].join(', ')}! +1 Bonus Throw!`, actorColor);
  }

  if (chosen.will_finish) {
    targetPlayer.finished_count = targetPlayer.pawns.filter((p) => p.progress >= TOTAL_STEPS).length;
    if (chosen.will_capture.length === 0) state.bonus_throws_remaining += 1;
    appendEvent(state, 'move', `${targetPlayer.name}'s piece reached Charkoni Home! (${targetPlayer.finished_count}/4)`, targetColor);

    if (targetPlayer.finished_count === 4) {
      if (state.rules.team_mode === 'teams' && Object.keys(state.players).length === 4) {
        const partner = state.players[TEAM_PARTNER[targetColor]];
        if (partner.finished_count === 4) {
          state.phase = 'finished';
          state.winner_color = targetColor;
          state.winner_team = TEAM_NAMES[targetColor];
          state.valid_moves = [];
          appendEvent(state, 'win', `${state.winner_team} won the Pachisi match!`, targetColor);
          return { state, moveRes: chosen, actorColor };
        }
      } else {
        state.phase = 'finished';
        state.winner_color = targetColor;
        state.valid_moves = [];
        appendEvent(state, 'win', `${targetPlayer.name} won the Pachisi match!`, targetColor);
        return { state, moveRes: chosen, actorColor };
      }
    }
  } else if (chosen.will_capture.length === 0) {
    appendEvent(
      state,
      'move',
      `${targetPlayer.name}'s piece ${chosen.from_progress === 0 ? 'entered the board' : `moved to step ${chosen.to_progress}`}.`,
      targetColor
    );
  }

  state.valid_moves = computeValidMoves(state, actorColor);
  if (state.valid_moves.length > 0) {
    return { state, moveRes: chosen, actorColor };
  }

  if (state.bonus_throws_remaining > 0) {
    state.pending_throws = [];
    state.valid_moves = [];
    state.consecutive_grace_count = 0;
    state.turn_phase = 'throw';
    appendEvent(state, 'info', `${current.name} gets a bonus throw!`, actorColor);
  } else {
    advanceTurn(state);
  }
  return { state, moveRes: chosen, actorColor };
}

export function localChooseAiMove(state) {
  const actorColor = state.turn_order[state.current_turn_index];
  return state.valid_moves.reduce((best, m) => {
    const score = (opt) => {
      let s = opt.to_progress * 0.35;
      if (opt.will_finish) s += 120;
      if (opt.will_capture.length) s += 95 * opt.will_capture.length;
      if (opt.from_progress === 0) s += 42;
      if (opt.is_safe_landing) s += 36;
      if (opt.from_progress < 77 && opt.to_progress >= 77 && opt.to_progress < TOTAL_STEPS) s += 55;
      const cur = getGridCoord(actorColor, opt.from_progress);
      if (opt.from_progress >= 1 && opt.from_progress <= 76 && cur && !isCharkhaCoord(cur[0], cur[1])) s += 10;
      return s;
    };
    return score(m) > score(best) ? m : best;
  });
}

export function localRematchState(prevState) {
  const state = structuredClone(prevState);
  for (const [color, p] of Object.entries(state.players)) {
    p.pawns = createPawns(color);
    p.finished_count = 0;
    p.captures_made = 0;
  }
  state.phase = 'playing';
  state.current_turn_index = 0;
  state.turn_phase = 'throw';
  state.pending_throws = [];
  state.last_throw = null;
  state.consecutive_grace_count = 0;
  state.bonus_throws_remaining = 0;
  state.valid_moves = [];
  state.winner_color = null;
  state.winner_team = null;
  state.turn_number = 1;
  const first = state.players[state.turn_order[0]];
  appendEvent(state, 'info', `Rematch started! ${first.name} goes first.`, first.color);
  return state;
}

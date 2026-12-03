/* =================================================================
   主程式：音效引擎、多風格粒子系統、消失 Minimax AI、PeerJS P2P、UI 控制
   ================================================================= */
import {
  SKINS, EFFECTS, THEMES,
  getSkin, renderPieceSVG, getRankInfo, todayKey
} from './catalog.js';
import { Cloud } from './cloud.js';

/* =================================================================
   1. Web Audio API 程式合成音效引擎
   ================================================================= */
const SoundFX = (() => {
  let ctx = null;
  let enabled = true;

  function init() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  ['pointerdown', 'keydown'].forEach(evt => {
    window.addEventListener(evt, init, { once: true, passive: true });
  });

  function playPlace(player) {
    if (!enabled) return;
    init();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = player === 'X' ? 'triangle' : 'sine';
    const base = player === 'X' ? 520 : 390;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.08);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  function playVanish() {
    if (!enabled) return;
    init();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.22);
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.22);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  function playWin() {
    if (!enabled) return;
    init();
    if (!ctx) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const now = ctx.currentTime + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.19, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.35);
    });
  }

  function playCoin() {
    if (!enabled) return;
    init();
    if (!ctx) return;
    [987.77, 1318.51].forEach((freq, i) => {
      const now = ctx.currentTime + i * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    });
  }

  function playClick() {
    if (!enabled) return;
    init();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  function toggle() {
    enabled = !enabled;
    if (enabled) playClick();
    return enabled;
  }

  return { playPlace, playVanish, playWin, playCoin, playClick, toggle };
})();

/* =================================================================
   2. 按需渲染 Canvas 粒子與多風格特效引擎
   ================================================================= */
const Particles = (() => {
  const canvas = document.getElementById('particle-canvas');
  const ctx = canvas.getContext('2d');
  let particles = [];
  let rings = [];
  let bolts = [];
  let rafId = null;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function wake() {
    if (!rafId) rafId = requestAnimationFrame(loop);
  }

  function spawnEffect(x, y, color, fxId = 'spark', intensity = 1) {
    const count = Math.round(16 * intensity);

    if (fxId === 'shockwave' || fxId === 'supernova') {
      rings.push({ x, y, r: 8, maxR: 58 * intensity, color, alpha: 0.95, lw: 4 });
      if (fxId === 'supernova') {
        rings.push({ x, y, r: 2, maxR: 84 * intensity, color: '#ffffff', alpha: 0.75, lw: 2.5 });
      }
    }

    if (fxId === 'lightning') {
      const boltCount = Math.round(5 * intensity);
      for (let b = 0; b < boltCount; b++) {
        const angle = (Math.PI * 2 * b) / boltCount + Math.random() * 0.5;
        const pts = [{ x, y }];
        let cx = x, cy = y;
        for (let s = 1; s <= 4; s++) {
          const dist = (14 + Math.random() * 14) * intensity;
          const jitter = (Math.random() - 0.5) * 0.8;
          cx += Math.cos(angle + jitter) * dist;
          cy += Math.sin(angle + jitter) * dist;
          pts.push({ x: cx, y: cy });
        }
        bolts.push({ pts, color, alpha: 1 });
      }
    }

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (1.6 + Math.random() * 3.8) * intensity;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: fxId === 'sakura' ? 4 + Math.random() * 3 : 2 + Math.random() * 3,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.22,
        shape: fxId === 'sakura' ? 'petal' : (fxId === 'supernova' ? 'star' : 'dot'),
        color: fxId === 'sakura' ? (i % 2 ? '#fda4af' : '#f472b6') : color,
        alpha: 1,
        decay: fxId === 'sakura' ? 0.015 : 0.024 + Math.random() * 0.02
      });
    }
    wake();
  }

  function fireworks(color, fxId = 'spark') {
    const w = window.innerWidth;
    const h = window.innerHeight;
    [0.24, 0.5, 0.76].forEach((rx, idx) => {
      setTimeout(() => {
        spawnEffect(w * rx, h * (0.3 + Math.random() * 0.24), color, fxId, 1.45);
      }, idx * 150);
    });
  }

  function loop() {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.r += (r.maxR - r.r) * 0.16 + 1.2;
      r.alpha -= 0.045;
      if (r.alpha <= 0) { rings.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = r.alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lw;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.alpha -= 0.085;
      if (b.alpha <= 0) { bolts.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = b.alpha;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      b.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
      ctx.stroke();
      ctx.restore();
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.96;
      p.vy = p.vy * 0.96 + (p.shape === 'petal' ? 0.09 : 0.05);
      p.rot += p.vrot;
      p.alpha -= p.decay;
      if (p.alpha <= 0) { particles.splice(i, 1); continue; }

      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.shape === 'petal') {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'star') {
        ctx.fillRect(-p.size, -1.2, p.size * 2, 2.4);
        ctx.fillRect(-1.2, -p.size, 2.4, p.size * 2);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (particles.length || rings.length || bolts.length) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  }

  return { spawnEffect, fireworks };
})();

/* =================================================================
   3. 核心遊戲狀態 & 消失機制 Minimax AI
   ================================================================= */
const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

const Game = {
  mode: 'local',
  aiDiff: 'hard',
  queues: { X: [], O: [] },
  turn: 'X',
  roundNum: 1,
  step: 0,
  scores: { X: 0, O: 0 },
  gameOver: false,
  matchSettled: false,
  myRole: 'X',
  isLocked: false,
  aiTimer: null,
  rematchMe: false,
  rematchPeer: false,
  players: {
    X: { name: '玩家 X', elo: 1000, skin: 'classic', fx: 'spark' },
    O: { name: '玩家 O', elo: 1000, skin: 'classic', fx: 'spark' }
  }
};

function getWinningLine(queue) {
  if (queue.length < 3) return null;
  const set = new Set(queue);
  for (const line of WIN_LINES) {
    if (set.has(line[0]) && set.has(line[1]) && set.has(line[2])) return line;
  }
  return null;
}

const AI = (() => {
  function avail(qx, qo) {
    const occ = new Set([...qx, ...qo]);
    const res = [];
    for (let i = 0; i < 9; i++) if (!occ.has(i)) res.push(i);
    return res;
  }

  function apply(q, idx) {
    return q.length === 3 ? [q[1], q[2], idx] : [...q, idx];
  }

  function evaluate(qx, qo, turn) {
    let score = 0;
    const keepO = (qo.length === 3 && turn === 'O') ? qo.slice(1) : qo;
    const keepX = (qx.length === 3 && turn === 'X') ? qx.slice(1) : qx;
    const sO = new Set(keepO);
    const sX = new Set(keepX);
    for (const [a, b, c] of WIN_LINES) {
      const o = (sO.has(a) ? 1 : 0) + (sO.has(b) ? 1 : 0) + (sO.has(c) ? 1 : 0);
      const x = (sX.has(a) ? 1 : 0) + (sX.has(b) ? 1 : 0) + (sX.has(c) ? 1 : 0);
      if (o === 2 && x === 0) score += 12;
      if (x === 2 && o === 0) score -= 14;
    }
    if (sO.has(4)) score += 4;
    if (sX.has(4)) score -= 4;
    return score;
  }

  function minimax(qx, qo, isMax, depth, maxDepth, alpha, beta) {
    if (getWinningLine(qo)) return 100 - depth;
    if (getWinningLine(qx)) return depth - 100;
    if (depth >= maxDepth) return evaluate(qx, qo, isMax ? 'O' : 'X');

    const moves = avail(qx, qo);
    if (isMax) {
      let best = -Infinity;
      for (const m of moves) {
        const val = minimax(qx, apply(qo, m), false, depth + 1, maxDepth, alpha, beta);
        if (val > best) best = val;
        if (best > alpha) alpha = best;
        if (beta <= alpha) break;
      }
      return best;
    }
    let best = Infinity;
    for (const m of moves) {
      const val = minimax(apply(qx, m), qo, true, depth + 1, maxDepth, alpha, beta);
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }

  function chooseMove(qx, qo, diff) {
    const moves = avail(qx, qo);
    if (!moves.length) return -1;

    if (diff === 'easy') {
      if (Math.random() < 0.3) {
        for (const m of moves) if (getWinningLine(apply(qo, m))) return m;
      }
      return moves[Math.floor(Math.random() * moves.length)];
    }

    if (diff === 'medium') {
      for (const m of moves) if (getWinningLine(apply(qo, m))) return m;
      for (const m of moves) if (getWinningLine(apply(qx, m))) return m;
      if (moves.includes(4) && Math.random() < 0.65) return 4;
      return moves[Math.floor(Math.random() * moves.length)];
    }

    let bestScore = -Infinity;
    let bestMoves = [];
    for (const m of moves) {
      const s = minimax(qx, apply(qo, m), false, 1, 6, -Infinity, Infinity);
      if (s > bestScore) { bestScore = s; bestMoves = [m]; }
      else if (s === bestScore) bestMoves.push(m);
    }
    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }

  return { chooseMove };
})();

/* =================================================================
   4. PeerJS (WebRTC P2P) 低延遲連線模組（含造型/檔案握手同步）
   ================================================================= */
const Net = (() => {
  const PREFIX = 'inf-ttt-v2-';
  const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' }
  ];

  let peer = null;
  let conn = null;
  let roomCode = '';
  let isHost = false;
  let pingTimer = null;
  let lastPongAt = 0;

  function myHandshakeInfo() {
    const p = Cloud.getProfile();
    return {
      name: p.name,
      elo: p.elo,
      skin: p.equippedSkin,
      fx: p.equippedFx
    };
  }

  function genCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  function cleanup() {
    clearInterval(pingTimer);
    pingTimer = null;
    if (conn) { try { conn.close(); } catch (_) {} conn = null; }
    if (peer) { try { peer.destroy(); } catch (_) {} peer = null; }
  }

  function ensurePeerJS() {
    if (typeof window.Peer === 'undefined') {
      UI.toast('網路元件載入中，請確認網路連線');
      return false;
    }
    return true;
  }

  function bindConnection(c) {
    conn = c;
    lastPongAt = Date.now();

    conn.on('open', () => {
      UI.hideReconnect();
      UI.setNetStatus('ok', 'P2P 已連線');
      startHeartbeat();
      // 雙方交換暱稱、ELO、造型與特效設定
      send({ type: 'HELLO', profile: myHandshakeInfo() });
    });

    conn.on('data', handlePacket);
    conn.on('close', () => handleDisconnect('對手已離線或連線中斷'));
    conn.on('error', () => handleDisconnect('網路傳輸異常'));
  }

  function startHeartbeat() {
    clearInterval(pingTimer);
    lastPongAt = Date.now();
    pingTimer = setInterval(() => {
      if (!conn || !conn.open) return;
      if (Date.now() - lastPongAt > 10000) {
        handleDisconnect('連線逾時');
        return;
      }
      send({ type: 'PING', ts: Date.now() });
    }, 3000);
  }

  function handleDisconnect(msg) {
    clearInterval(pingTimer);
    UI.setNetStatus('err', '已斷線');
    if (Game.mode === 'online' && document.getElementById('screen-game').classList.contains('active')) {
      UI.showReconnect(msg);
    }
  }

  function send(payload) {
    if (conn && conn.open) conn.send(payload);
  }

  function handlePacket(data) {
    if (!data || typeof data !== 'object') return;
    lastPongAt = Date.now();

    switch (data.type) {
      case 'PING':
        send({ type: 'PONG', ts: data.ts });
        break;

      case 'PONG':
        UI.updatePing(Math.max(1, Date.now() - data.ts));
        break;

      case 'HELLO': {
        const opp = data.profile || { name: '對手', elo: 1000, skin: 'classic', fx: 'spark' };
        const me = myHandshakeInfo();
        if (isHost) {
          Game.players.X = me;
          Game.players.O = opp;
          send({ type: 'START', players: Game.players });
          startGame('online', 'X');
        }
        break;
      }

      case 'START':
        if (data.players) Game.players = data.players;
        startGame('online', 'O');
        break;

      case 'MOVE':
        if (Game.gameOver || data.step !== Game.step + 1 || Game.turn === Game.myRole) return;
        executeMove(data.index);
        break;

      case 'REMATCH_REQ':
        Game.rematchPeer = true;
        if (Game.rematchMe) {
          nextRound();
        } else {
          UI.toast('對手想再來一局！');
          const btn = document.getElementById('btn-play-again');
          if (btn) btn.textContent = '⚡ 對手已準備・點此開局';
        }
        break;

      case 'RESTART_NOW':
        Game.roundNum = data.roundNum || Game.roundNum + 1;
        resetRound();
        UI.toast('對手已重新開始本局');
        break;
    }
  }

  function createRoom() {
    if (!ensurePeerJS()) return;
    cleanup();
    isHost = true;
    roomCode = genCode();
    UI.showWaitStep(roomCode, '正在註冊 4 碼房號...');

    peer = new window.Peer(PREFIX + roomCode, { debug: 0, config: { iceServers: ICE_SERVERS } });
    peer.on('open', () => UI.setWaitStatus('房間已就緒，等待對手加入...'));
    peer.on('connection', (incoming) => {
      if (conn && conn.open) { incoming.close(); return; }
      UI.setWaitStatus('對手已連線，正在同步資料...');
      bindConnection(incoming);
    });
    peer.on('error', (err) => {
      if (err.type === 'unavailable-id') createRoom();
      else UI.setWaitStatus('建立失敗，請檢查網路狀態');
    });
  }

  function joinRoom(code) {
    if (!ensurePeerJS()) return;
    const clean = code.trim().toUpperCase();
    if (clean.length !== 4) { UI.setJoinStatus('請輸入 4 碼房號'); return; }
    cleanup();
    isHost = false;
    roomCode = clean;
    UI.setJoinStatus(`正在連線至房間 ${roomCode}...`);

    peer = new window.Peer(undefined, { debug: 0, config: { iceServers: ICE_SERVERS } });
    peer.on('open', () => {
      bindConnection(peer.connect(PREFIX + roomCode, { reliable: true }));
    });
    peer.on('error', (err) => {
      UI.setJoinStatus(err.type === 'peer-unavailable' ? '找不到該房間，請確認房號' : '連線失敗，請稍後再試');
    });
  }

  function reconnect() {
    if (!roomCode) return;
    UI.toast('正在重新連線...');
    if (isHost) createRoom(); else joinRoom(roomCode);
  }

  return { createRoom, joinRoom, reconnect, send, cleanup, getRoomCode: () => roomCode };
})();

/* =================================================================
   5. UI 渲染與商店 / 排行榜 / 帳號控制
   ================================================================= */
const UI = (() => {
  const boardEl = document.getElementById('board');
  const winSvg = document.getElementById('win-line-svg');
  const toastEl = document.getElementById('toast');
  let toastTimer = null;
  let activeShopTab = 'skins';

  function initBoardDOM() {
    boardEl.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.index = i;
      // 使用 pointerdown 讓手機點擊落子零延遲
      cell.addEventListener('pointerdown', (e) => {
        if (e.button && e.button !== 0) return;
        handleCellClick(i);
      });
      boardEl.appendChild(cell);
    }
  }

  function getCellCenter(index) {
    const rect = boardEl.children[index].getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  function playVanishEffect(index, player) {
    const cell = boardEl.children[index];
    const pInfo = Game.players[player];
    const ghost = document.createElement('div');
    ghost.className = 'vanish-ghost';
    ghost.innerHTML = renderPieceSVG(player, pInfo.skin);
    cell.appendChild(ghost);
    setTimeout(() => ghost.remove(), 320);

    const pos = getCellCenter(index);
    const skin = getSkin(pInfo.skin);
    const color = player === 'X' ? skin.xColor : skin.oColor;
    Particles.spawnEffect(pos.x, pos.y, color, pInfo.fx, 1.05);
  }

  function renderBoard() {
    const cells = boardEl.children;
    for (let i = 0; i < 9; i++) {
      const cell = cells[i];
      const owner = Game.queues.X.includes(i) ? 'X' : (Game.queues.O.includes(i) ? 'O' : '');
      const skinKey = owner ? `${owner}:${Game.players[owner].skin}` : '';

      if (cell.dataset.skinKey !== skinKey) {
        cell.dataset.skinKey = skinKey;
        const old = cell.querySelector(':scope > .piece-svg');
        if (old) old.remove();
        if (owner) cell.insertAdjacentHTML('beforeend', renderPieceSVG(owner, Game.players[owner].skin));
      }
      cell.classList.toggle('occupied', Boolean(owner));
    }

    updateDots('dots-x', Game.queues.X.length, 'filled-x');
    updateDots('dots-o', Game.queues.O.length, 'filled-o');

    document.getElementById('card-x').classList.toggle('active-x', !Game.gameOver && Game.turn === 'X');
    document.getElementById('card-o').classList.toggle('active-o', !Game.gameOver && Game.turn === 'O');

    const banner = document.getElementById('turn-banner');
    if (!Game.gameOver) {
      if (Game.mode === 'online') {
        banner.textContent = Game.turn === Game.myRole
          ? `輪到你落子 (${Game.myRole})`
          : `等待 ${Game.players[Game.turn].name} 落子...`;
      } else if (Game.mode === 'ai') {
        banner.textContent = Game.turn === 'X' ? '輪到你落子 (X)' : 'AI 思考中...';
      } else {
        banner.textContent = `輪到 ${Game.players[Game.turn].name} 落子`;
      }
    }
  }

  function updateDots(id, count, cls) {
    const dots = document.getElementById(id).children;
    for (let i = 0; i < 3; i++) dots[i].classList.toggle(cls, i < count);
  }

  function drawWinLine(line, winner) {
    const wrapRect = document.getElementById('board-wrap').getBoundingClientRect();
    const p1 = getCellCenter(line[0]);
    const p2 = getCellCenter(line[2]);
    const skin = getSkin(Game.players[winner].skin);
    const color = winner === 'X' ? skin.xColor : skin.oColor;

    winSvg.innerHTML = `<line class="win-line-path"
      x1="${p1.x - wrapRect.left}" y1="${p1.y - wrapRect.top}"
      x2="${p2.x - wrapRect.left}" y2="${p2.y - wrapRect.top}"
      stroke="${color}" style="filter:drop-shadow(0 0 10px ${color});" />`;
  }

  function renderProfileHUD(p, user) {
    document.body.dataset.theme = p.equippedTheme || 'midnight';
    const rank = getRankInfo(p.elo);

    document.getElementById('hud-name').textContent = p.name;
    const rankEl = document.getElementById('hud-rank');
    rankEl.textContent = rank.label;
    rankEl.style.color = rank.color;
    document.getElementById('hud-elo').textContent = `ELO ${p.elo}`;
    document.getElementById('hud-coins').textContent = p.coins;
    document.getElementById('shop-coins').textContent = p.coins;

    const badge = document.getElementById('hud-cloud-badge');
    badge.textContent = user ? '雲端' : '本地';
    badge.classList.toggle('online', Boolean(user));

    document.getElementById('daily-dot').classList.toggle('show', p.lastDaily !== todayKey());

    // 若商店或帳號視窗正開著，即時更新內容
    if (document.getElementById('modal-shop').classList.contains('open')) renderShop();
    if (document.getElementById('modal-account').classList.contains('open')) renderAccountModal();
  }

  function renderShop(tab = activeShopTab) {
    activeShopTab = tab;
    document.querySelectorAll('.shop-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
    const grid = document.getElementById('shop-grid');
    const p = Cloud.getProfile();
    const list = tab === 'skins' ? SKINS : (tab === 'effects' ? EFFECTS : THEMES);
    const ownKey = tab === 'skins' ? 'ownedSkins' : (tab === 'effects' ? 'ownedFx' : 'ownedThemes');
    const eqKey = tab === 'skins' ? 'equippedSkin' : (tab === 'effects' ? 'equippedFx' : 'equippedTheme');

    grid.innerHTML = list.map(item => {
      const owned = p[ownKey].includes(item.id);
      const equipped = p[eqKey] === item.id;
      let preview = '';
      if (tab === 'skins') {
        preview = `${renderPieceSVG('X', item.id)}${renderPieceSVG('O', item.id)}`;
      } else if (tab === 'effects') {
        preview = `<span style="font-size:1.8rem">${item.icon}</span>`;
      } else {
        preview = `<div class="theme-swatch" style="background:${item.swatch}"></div>`;
      }

      const actionBtn = equipped
        ? `<button class="btn btn-sm" disabled>已裝備</button>`
        : owned
          ? `<button class="btn btn-primary btn-sm" data-act="equip" data-id="${item.id}">裝備</button>`
          : `<button class="btn btn-sm" data-act="buy" data-id="${item.id}">🪙 ${item.price}</button>`;

      const testBtn = tab === 'effects'
        ? `<button class="btn btn-sm" data-act="demo" data-id="${item.id}">試看</button>`
        : '';

      return `<div class="shop-item ${equipped ? 'equipped' : ''}">
        <div class="shop-preview">${preview}</div>
        <div class="shop-name">${item.name}</div>
        <div class="shop-desc">${item.desc}</div>
        <div class="shop-actions">${testBtn}${actionBtn}</div>
      </div>`;
    }).join('');
  }

  async function openLeaderboard() {
    openModal('modal-leaderboard');
    const listEl = document.getElementById('lb-list');
    const hintEl = document.getElementById('lb-hint');
    listEl.innerHTML = '<div class="muted-center">讀取排行榜中...</div>';
    hintEl.textContent = '';

    try {
      const { isCloud, rows } = await Cloud.fetchLeaderboard();
      listEl.innerHTML = rows.map((r, i) => {
        const rk = getRankInfo(r.elo);
        return `<div class="lb-row ${r.isMe ? 'me' : ''}">
          <div class="lb-left">
            <span class="lb-rank">${i < 3 ? ['🥇','🥈','🥉'][i] : i + 1}</span>
            <div>
              <div>${escapeHTML(r.name)}</div>
              <div style="font-size:0.7rem;color:${rk.color}">${rk.label}・${r.wins} 勝</div>
            </div>
          </div>
          <div class="lb-elo">${r.elo}</div>
        </div>`;
      }).join('');
      hintEl.textContent = isCloud ? '顯示全球前 20 名玩家（依線上排位 ELO 排序）' : '目前為本地模式；設定 Firebase 後即顯示全球排行榜';
    } catch (_) {
      listEl.innerHTML = '<div class="muted-center">讀取失敗，請確認網路連線</div>';
    }
  }

  function renderAccountModal() {
    const p = Cloud.getProfile();
    const user = Cloud.getUser();
    const ready = Cloud.isCloudReady();
    const total = p.wins + p.losses;
    const rate = total ? Math.round((p.wins / total) * 100) : 0;

    document.getElementById('acc-status').textContent = user
      ? `✅ 已登入雲端帳號：${user.email || user.displayName || 'Google 玩家'}`
      : '📱 目前為本地訪客模式（資料存於本機瀏覽器）';

    document.getElementById('acc-stats').innerHTML = `
      <div class="stat-box"><div class="stat-val">${p.elo}</div><div class="stat-lbl">ELO 積分</div></div>
      <div class="stat-box"><div class="stat-val">${p.wins}</div><div class="stat-lbl">勝場數</div></div>
      <div class="stat-box"><div class="stat-val">${rate}%</div><div class="stat-lbl">勝率</div></div>
    `;

    document.getElementById('acc-name-input').value = p.name;
    document.getElementById('acc-auth-section').style.display = (ready && !user) ? 'block' : 'none';
    document.getElementById('btn-logout').style.display = (ready && user) ? 'inline-flex' : 'none';
    document.getElementById('acc-cloud-tip').textContent = ready
      ? (user ? '造型、金幣與積分將自動同步至所有裝置' : '登入後即可跨裝置同步造型與參與全球排行')
      : '提示：於 cloud.js 填入 Firebase 設定即可開啟雲端帳號功能';
  }

  function escapeHTML(str) {
    return String(str).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
  }
  function openModal(id) { document.getElementById(id).classList.add('open'); }
  function closeModal(id) { document.getElementById(id).classList.remove('open'); }

  return {
    initBoardDOM,
    renderBoard,
    playVanishEffect,
    drawWinLine,
    clearWinLine: () => { winSvg.innerHTML = ''; },
    updateScores: () => {
      document.getElementById('score-x').textContent = Game.scores.X;
      document.getElementById('score-o').textContent = Game.scores.O;
    },
    renderProfileHUD,
    renderShop,
    openLeaderboard,
    renderAccountModal,
    getActiveShopTab: () => activeShopTab,
    getCellCenter,
    showScreen,
    openModal,
    closeModal,
    toast,
    setNetStatus: (state, text) => {
      document.getElementById('net-dot').className = 'status-dot' + (state === 'warn' ? ' warn' : state === 'err' ? ' err' : '');
      document.getElementById('net-status-text').textContent = text;
    },
    updatePing: (ms) => {
      document.getElementById('net-ping').textContent = `${ms} ms`;
      UI.setNetStatus(ms < 100 ? 'ok' : ms < 250 ? 'warn' : 'err', ms < 100 ? 'P2P 已連線' : ms < 250 ? '延遲略高' : '網路不穩');
    },
    showReconnect: (msg) => {
      const el = document.getElementById('reconnect-banner');
      el.querySelector('span').textContent = msg;
      el.classList.add('show');
    },
    hideReconnect: () => document.getElementById('reconnect-banner').classList.remove('show'),
    showWaitStep: (code, status) => {
      document.getElementById('online-step-choose').style.display = 'none';
      document.getElementById('online-step-wait').style.display = 'block';
      document.getElementById('display-room-code').textContent = code;
      document.getElementById('online-wait-status').textContent = status;
    },
    resetOnlineModal: () => {
      document.getElementById('online-step-choose').style.display = 'block';
      document.getElementById('online-step-wait').style.display = 'none';
      document.getElementById('online-join-status').textContent = '';
      document.getElementById('input-room-code').value = '';
    },
    setWaitStatus: (t) => document.getElementById('online-wait-status').textContent = t,
    setJoinStatus: (t) => document.getElementById('online-join-status').textContent = t
  };
})();

/* =================================================================
   6. 遊戲流程控制
   ================================================================= */
function startGame(mode, myRole = 'X') {
  Game.mode = mode;
  Game.myRole = myRole;
  Game.roundNum = 1;
  Game.scores = { X: 0, O: 0 };

  const p = Cloud.getProfile();
  const netBar = document.getElementById('net-bar');

  if (mode === 'local') {
    Game.players.X = { name: `${p.name} (X)`, elo: null, skin: p.equippedSkin, fx: p.equippedFx };
    Game.players.O = { name: '玩家 O', elo: null, skin: p.equippedSkin, fx: p.equippedFx };
    netBar.classList.remove('visible');
  } else if (mode === 'ai') {
    const diffLabel = { easy: 'AI・簡單', medium: 'AI・中等', hard: 'AI・困難' }[Game.aiDiff];
    const aiSkin = Game.aiDiff === 'hard' ? 'void' : (Game.aiDiff === 'medium' ? 'cyber' : 'classic');
    Game.players.X = { name: p.name, elo: p.elo, skin: p.equippedSkin, fx: p.equippedFx };
    Game.players.O = { name: diffLabel, elo: null, skin: aiSkin, fx: 'spark' };
    netBar.classList.remove('visible');
  } else {
    netBar.classList.add('visible');
    document.getElementById('net-room-pill').textContent = Net.getRoomCode();
  }

  document.getElementById('label-x').textContent = Game.players.X.name;
  document.getElementById('label-o').textContent = Game.players.O.name;
  document.getElementById('elo-x').textContent = Game.players.X.elo ? `ELO ${Game.players.X.elo}` : '';
  document.getElementById('elo-o').textContent = Game.players.O.elo ? `ELO ${Game.players.O.elo}` : '';

  UI.hideReconnect();
  UI.updateScores();
  UI.closeModal('modal-online');
  UI.showScreen('screen-game');
  resetRound();
}

function resetRound() {
  clearTimeout(Game.aiTimer);
  Game.queues = { X: [], O: [] };
  Game.turn = Game.roundNum % 2 === 1 ? 'X' : 'O';
  Game.step = 0;
  Game.gameOver = false;
  Game.matchSettled = false;
  Game.isLocked = false;
  Game.rematchMe = false;
  Game.rematchPeer = false;

  UI.clearWinLine();
  UI.closeModal('modal-gameover');
  UI.renderBoard();

  if (Game.mode === 'ai' && Game.turn === 'O') triggerAIMove();
}

function nextRound() {
  Game.roundNum += 1;
  resetRound();
}

function handleCellClick(index) {
  if (Game.gameOver || Game.isLocked) return;
  if (Game.queues.X.includes(index) || Game.queues.O.includes(index)) return;
  if (Game.mode === 'online' && Game.turn !== Game.myRole) return;
  if (Game.mode === 'ai' && Game.turn !== 'X') return;

  if (Game.mode === 'online') {
    Net.send({ type: 'MOVE', index, step: Game.step + 1 });
  }
  executeMove(index);
}

function executeMove(index) {
  if (Game.gameOver) return;
  const player = Game.turn;
  const q = Game.queues[player];
  const pInfo = Game.players[player];

  if (q.length === 3) {
    const removedIdx = q.shift();
    UI.playVanishEffect(removedIdx, player);
    SoundFX.playVanish();
  }

  q.push(index);
  Game.step += 1;
  SoundFX.playPlace(player);

  const pos = UI.getCellCenter(index);
  const skin = getSkin(pInfo.skin);
  const color = player === 'X' ? skin.xColor : skin.oColor;
  Particles.spawnEffect(pos.x, pos.y, color, pInfo.fx, 0.72);

  const winLine = getWinningLine(q);
  if (winLine) {
    Game.gameOver = true;
    Game.scores[player] += 1;
    UI.renderBoard();
    UI.updateScores();
    UI.drawWinLine(winLine, player);
    SoundFX.playWin();
    Particles.fireworks(color, pInfo.fx);
    document.getElementById('turn-banner').textContent = `🎉 ${pInfo.name} 獲勝！`;

    settleAndShowModal(player);
    return;
  }

  Game.turn = player === 'X' ? 'O' : 'X';
  UI.renderBoard();

  if (Game.mode === 'ai' && Game.turn === 'O') triggerAIMove();
}

function triggerAIMove() {
  Game.isLocked = true;
  clearTimeout(Game.aiTimer);
  Game.aiTimer = setTimeout(() => {
    if (Game.gameOver || Game.mode !== 'ai') return;
    const move = AI.chooseMove(Game.queues.X, Game.queues.O, Game.aiDiff);
    Game.isLocked = false;
    if (move !== -1) executeMove(move);
  }, 340);
}

async function settleAndShowModal(winner) {
  let rewardRes = { coinDelta: 0, eloDelta: 0 };
  if (!Game.matchSettled) {
    Game.matchSettled = true;
    const oppRole = Game.myRole === 'X' ? 'O' : 'X';
    const didWin = Game.mode === 'local' ? true : (winner === Game.myRole);
    rewardRes = await Cloud.recordMatch({
      mode: Game.mode,
      aiDiff: Game.aiDiff,
      didWin,
      oppElo: Game.players[oppRole].elo || 1000
    });
  }

  setTimeout(() => {
    if (!Game.gameOver) return;
    const titleEl = document.getElementById('go-title');
    const iconEl = document.getElementById('go-icon');
    const scoreEl = document.getElementById('go-score');
    const rewardsEl = document.getElementById('go-rewards');
    const btnAgain = document.getElementById('btn-play-again');

    btnAgain.disabled = false;
    btnAgain.textContent = Game.rematchPeer ? '⚡ 對手已準備・點此開局' : '⚡ 再來一局';

    if (Game.mode === 'online' || Game.mode === 'ai') {
      const iWon = winner === Game.myRole;
      iconEl.textContent = iWon ? '🏆' : '💥';
      titleEl.textContent = iWon ? '你贏得了勝利！' : '惜敗，再戰一局！';
    } else {
      iconEl.textContent = '🏆';
      titleEl.textContent = `${Game.players[winner].name} 獲勝！`;
    }

    const winSkin = getSkin(Game.players[winner].skin);
    titleEl.style.color = winner === 'X' ? winSkin.xColor : winSkin.oColor;
    scoreEl.textContent = `目前戰績：X ${Game.scores.X} - ${Game.scores.O} O`;

    const chips = [];
    if (rewardRes.coinDelta > 0) chips.push(`<span class="reward-chip coin">+${rewardRes.coinDelta} 🪙</span>`);
    if (rewardRes.eloDelta !== 0) {
      const up = rewardRes.eloDelta > 0;
      chips.push(`<span class="reward-chip ${up ? 'elo-up' : 'elo-down'}">ELO ${up ? '+' : ''}${rewardRes.eloDelta}</span>`);
    }
    rewardsEl.innerHTML = chips.join('');
    UI.openModal('modal-gameover');
  }, 620);
}

function copyText(text, msg) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(() => UI.toast(msg)).catch(() => fallbackCopy(text, msg));
  } else {
    fallbackCopy(text, msg);
  }
}

function fallbackCopy(text, msg) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); UI.toast(msg); } catch (_) { UI.toast('請手動複製'); }
  ta.remove();
}

/* =================================================================
   7. 事件綁定與啟動
   ================================================================= */
UI.initBoardDOM();
Cloud.subscribe((p, u) => UI.renderProfileHUD(p, u));
Cloud.init();

document.getElementById('btn-sound').addEventListener('click', (e) => {
  e.currentTarget.textContent = SoundFX.toggle() ? '🔊' : '🔇';
});

document.getElementById('btn-rules').addEventListener('click', () => { SoundFX.playClick(); UI.openModal('modal-rules'); });
document.getElementById('btn-close-rules').addEventListener('click', () => { SoundFX.playClick(); UI.closeModal('modal-rules'); });

// 每日簽到
document.getElementById('btn-daily').addEventListener('click', async () => {
  try {
    const res = await Cloud.claimDaily();
    if (res.ok) {
      SoundFX.playCoin();
      UI.toast(`簽到成功！獲得 +${res.coins} 🪙`);
    } else {
      SoundFX.playClick();
      UI.toast(res.msg);
    }
  } catch (_) {
    UI.toast('簽到失敗，請稍後再試');
  }
});

// 造型商店
document.getElementById('btn-shop').addEventListener('click', () => {
  SoundFX.playClick();
  UI.renderShop('skins');
  UI.openModal('modal-shop');
});
document.getElementById('btn-close-shop').addEventListener('click', () => { SoundFX.playClick(); UI.closeModal('modal-shop'); });

document.querySelectorAll('.shop-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    SoundFX.playClick();
    UI.renderShop(tab.dataset.tab);
  });
});

document.getElementById('shop-grid').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const act = btn.dataset.act;
  const id = btn.dataset.id;
  const tab = UI.getActiveShopTab();

  if (act === 'demo') {
    SoundFX.playVanish();
    const rect = btn.getBoundingClientRect();
    Particles.spawnEffect(rect.left + rect.width / 2, rect.top, '#00f0ff', id, 1.15);
    return;
  }

  try {
    if (act === 'buy') {
      const item = await Cloud.buyItem(tab, id);
      SoundFX.playCoin();
      UI.toast(`已購買並裝備「${item.name}」`);
    } else if (act === 'equip') {
      const item = await Cloud.equipItem(tab, id);
      SoundFX.playClick();
      UI.toast(`已裝備「${item.name}」`);
    }
  } catch (err) {
    UI.toast(err.message || '操作失敗');
  }
});

// 排行榜
document.getElementById('btn-leaderboard').addEventListener('click', () => {
  SoundFX.playClick();
  UI.openLeaderboard();
});
document.getElementById('btn-close-lb').addEventListener('click', () => { SoundFX.playClick(); UI.closeModal('modal-leaderboard'); });

// 帳號檔案
function openAccount() {
  SoundFX.playClick();
  UI.renderAccountModal();
  UI.openModal('modal-account');
}
document.getElementById('btn-account').addEventListener('click', openAccount);
document.getElementById('profile-bar').addEventListener('click', openAccount);
document.getElementById('btn-close-acc').addEventListener('click', () => { SoundFX.playClick(); UI.closeModal('modal-account'); });

document.getElementById('btn-save-name').addEventListener('click', async () => {
  try {
    await Cloud.updateNickname(document.getElementById('acc-name-input').value);
    SoundFX.playClick();
    UI.toast('暱稱已更新');
  } catch (e) { UI.toast(e.message); }
});

document.getElementById('btn-google-login').addEventListener('click', async () => {
  try {
    await Cloud.loginGoogle();
    UI.toast('Google 登入成功！');
  } catch (e) { UI.toast(`登入失敗：${e.code || e.message}`); }
});

document.getElementById('btn-email-login').addEventListener('click', async () => {
  try {
    await Cloud.loginEmail(document.getElementById('acc-email').value, document.getElementById('acc-pass').value);
    UI.toast('登入成功！');
  } catch (e) { UI.toast('帳號或密碼錯誤'); }
});

document.getElementById('btn-email-reg').addEventListener('click', async () => {
  try {
    await Cloud.registerEmail(document.getElementById('acc-email').value, document.getElementById('acc-pass').value);
    UI.toast('註冊並登入成功！');
  } catch (e) { UI.toast('註冊失敗（密碼至少 6 碼或信箱已註冊）'); }
});

document.getElementById('btn-logout').addEventListener('click', async () => {
  await Cloud.logout();
  UI.toast('已登出雲端帳號');
});

// 遊戲模式按鈕
document.getElementById('btn-mode-local').addEventListener('click', () => { SoundFX.playClick(); startGame('local', 'X'); });
document.querySelectorAll('.diff-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    SoundFX.playClick();
    Game.aiDiff = btn.dataset.diff;
    startGame('ai', 'X');
  });
});

// 線上配對
document.getElementById('btn-mode-online').addEventListener('click', () => {
  SoundFX.playClick();
  UI.resetOnlineModal();
  UI.openModal('modal-online');
});
document.getElementById('btn-create-room').addEventListener('click', () => { SoundFX.playClick(); Net.createRoom(); });
document.getElementById('btn-join-room').addEventListener('click', () => { SoundFX.playClick(); Net.joinRoom(document.getElementById('input-room-code').value); });
document.getElementById('btn-copy-code').addEventListener('click', () => { SoundFX.playClick(); copyText(Net.getRoomCode(), `已複製房號：${Net.getRoomCode()}`); });
document.getElementById('btn-copy-link').addEventListener('click', () => {
  SoundFX.playClick();
  copyText(`${location.origin}${location.pathname}?room=${Net.getRoomCode()}`, '已複製邀請連結！');
});
document.getElementById('net-room-pill').addEventListener('click', () => copyText(Net.getRoomCode(), `已複製房號：${Net.getRoomCode()}`));
document.getElementById('btn-close-online').addEventListener('click', () => { SoundFX.playClick(); Net.cleanup(); UI.closeModal('modal-online'); });
document.getElementById('btn-reconnect').addEventListener('click', () => { SoundFX.playClick(); Net.reconnect(); });

// 遊戲中控制
document.getElementById('btn-restart').addEventListener('click', () => {
  SoundFX.playClick();
  if (Game.mode === 'online') {
    Game.roundNum += 1;
    Net.send({ type: 'RESTART_NOW', roundNum: Game.roundNum });
    resetRound();
    UI.toast('已同步重新開局');
  } else {
    resetRound();
  }
});

function backToLobby() {
  SoundFX.playClick();
  clearTimeout(Game.aiTimer);
  if (Game.mode === 'online') Net.cleanup();
  UI.closeModal('modal-gameover');
  UI.showScreen('screen-lobby');
}
document.getElementById('btn-back-lobby').addEventListener('click', backToLobby);
document.getElementById('btn-go-lobby').addEventListener('click', backToLobby);

document.getElementById('btn-play-again').addEventListener('click', (e) => {
  SoundFX.playClick();
  if (Game.mode === 'online') {
    Game.rematchMe = true;
    Net.send({ type: 'REMATCH_REQ' });
    if (Game.rematchPeer) nextRound();
    else {
      e.currentTarget.disabled = true;
      e.currentTarget.textContent = '⏳ 等待對手確認...';
    }
  } else {
    nextRound();
  }
});

// 網址 ?room=XXXX 自動配對
window.addEventListener('DOMContentLoaded', () => {
  const code = new URLSearchParams(location.search).get('room');
  if (code && /^[A-Za-z0-9]{4}$/.test(code.trim())) {
    const clean = code.trim().toUpperCase();
    history.replaceState({}, document.title, location.pathname);
    UI.resetOnlineModal();
    document.getElementById('input-room-code').value = clean;
    UI.openModal('modal-online');
    Net.joinRoom(clean);
  }
});

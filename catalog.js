/* =================================================================
   商品目錄、棋子 SVG 繪製、段位與 ELO 計算（純資料與純函式模組）
   ================================================================= */

export const REWARDS = {
  DAILY_COINS: 80,
  LOCAL_WIN: 5,
  AI_WIN: { easy: 10, medium: 20, hard: 35 },
  AI_LOSS: 5,
  ONLINE_WIN: 50,
  ONLINE_LOSS: 15
};

export const SKINS = [
  {
    id: 'classic',
    name: '經典霓虹',
    desc: '純粹青藍與桃紅光束',
    price: 0,
    xColor: '#00f0ff',
    oColor: '#ff2e93'
  },
  {
    id: 'cyber',
    name: '賽博雙軌',
    desc: '科技感雙線與八角反應環',
    price: 120,
    xColor: '#38bdf8',
    oColor: '#e879f9'
  },
  {
    id: 'crimson',
    name: '烈焰刃鋒',
    desc: '銳利交叉光刃與雙重炎環',
    price: 200,
    xColor: '#fb7185',
    oColor: '#fb923c'
  },
  {
    id: 'gold',
    name: '皇家金輝',
    desc: '鎏金雙層漸層紋飾',
    price: 350,
    xColor: '#fde047',
    oColor: '#fb923c'
  },
  {
    id: 'prism',
    name: '極光稜鏡',
    desc: '多色霓虹漸層光譜',
    price: 480,
    xColor: '#34d399',
    oColor: '#f472b6'
  },
  {
    id: 'void',
    name: '虛空星環',
    desc: '星芒十字與行星雙軌道',
    price: 650,
    xColor: '#c084fc',
    oColor: '#22d3ee'
  }
];

export const EFFECTS = [
  { id: 'spark', name: '霓虹星火', desc: '標準光點消散特效', price: 0, icon: '✨' },
  { id: 'shockwave', name: '能量衝擊波', desc: '擴散震盪光環 + 星塵', price: 150, icon: '💫' },
  { id: 'sakura', name: '霓虹花瓣', desc: '飄落旋轉光影花瓣', price: 250, icon: '🌸' },
  { id: 'lightning', name: '高壓電弧', desc: '鋸齒閃電脈衝放電', price: 380, icon: '⚡' },
  { id: 'supernova', name: '超新星爆發', desc: '雙層衝擊波 + 星芒炸裂', price: 550, icon: '💥' }
];

export const THEMES = [
  { id: 'midnight', name: '深海霓虹', desc: '經典深夜藍調棋盤', price: 0, swatch: 'linear-gradient(135deg,#0f172a,#1e3a8a)' },
  { id: 'matrix', name: '駭客矩陣', desc: '翠綠終端機賽博網格', price: 180, swatch: 'linear-gradient(135deg,#052e16,#16a34a)' },
  { id: 'sunset', name: '合成器落日', desc: '紫紅復古 Synthwave', price: 280, swatch: 'linear-gradient(135deg,#3b0764,#db2777)' },
  { id: 'obsidian', name: '黑曜極簡', desc: '純黑高對比俐落邊框', price: 400, swatch: 'linear-gradient(135deg,#09090b,#3f3f46)' }
];

export const getSkin = (id) => SKINS.find(s => s.id === id) || SKINS[0];
export const getEffect = (id) => EFFECTS.find(e => e.id === id) || EFFECTS[0];
export const getTheme = (id) => THEMES.find(t => t.id === id) || THEMES[0];

/** 依造型與角色回傳純淨高效能 SVG */
export function renderPieceSVG(player, skinId = 'classic') {
  const skin = getSkin(skinId);
  const color = player === 'X' ? skin.xColor : skin.oColor;
  const glow = `filter:drop-shadow(0 0 8px ${color}99)`;

  if (skin.id === 'cyber') {
    if (player === 'X') {
      return `<svg class="piece-svg" style="${glow}" viewBox="0 0 100 100">
        <line x1="20" y1="20" x2="80" y2="80" stroke="${color}" stroke-width="14" stroke-linecap="square"/>
        <line x1="80" y1="20" x2="20" y2="80" stroke="${color}" stroke-width="14" stroke-linecap="square"/>
        <line x1="20" y1="20" x2="80" y2="80" stroke="#070b14" stroke-width="4"/>
        <line x1="80" y1="20" x2="20" y2="80" stroke="#070b14" stroke-width="4"/>
      </svg>`;
    }
    return `<svg class="piece-svg" style="${glow}" viewBox="0 0 100 100">
      <polygon points="34,14 66,14 86,34 86,66 66,86 34,86 14,66 14,34" fill="none" stroke="${color}" stroke-width="10"/>
      <circle cx="50" cy="50" r="18" fill="none" stroke="${color}" stroke-width="4" stroke-dasharray="10 6"/>
    </svg>`;
  }

  if (skin.id === 'crimson') {
    if (player === 'X') {
      return `<svg class="piece-svg" style="${glow}" viewBox="0 0 100 100">
        <polygon points="16,24 24,16 84,76 76,84" fill="${color}"/>
        <polygon points="84,24 76,16 16,76 24,84" fill="${color}"/>
        <circle cx="50" cy="50" r="6" fill="#fff"/>
      </svg>`;
    }
    return `<svg class="piece-svg" style="${glow}" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="34" fill="none" stroke="${color}" stroke-width="10"/>
      <circle cx="50" cy="50" r="22" fill="none" stroke="#fff3" stroke-width="4"/>
    </svg>`;
  }

  if (skin.id === 'gold') {
    const grad = player === 'X' ? 'url(#grad-gold-x)' : 'url(#grad-gold-o)';
    if (player === 'X') {
      return `<svg class="piece-svg" style="${glow}" viewBox="0 0 100 100">
        <line x1="20" y1="20" x2="80" y2="80" stroke="${grad}" stroke-width="14" stroke-linecap="round"/>
        <line x1="80" y1="20" x2="20" y2="80" stroke="${grad}" stroke-width="14" stroke-linecap="round"/>
        <polygon points="50,36 64,50 50,64 36,50" fill="none" stroke="#fef9c3" stroke-width="3.5"/>
      </svg>`;
    }
    return `<svg class="piece-svg" style="${glow}" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="33" fill="none" stroke="${grad}" stroke-width="12"/>
      <circle cx="50" cy="50" r="21" fill="none" stroke="#fef9c3" stroke-width="3"/>
    </svg>`;
  }

  if (skin.id === 'prism') {
    const grad = player === 'X' ? 'url(#grad-prism-x)' : 'url(#grad-prism-o)';
    if (player === 'X') {
      return `<svg class="piece-svg" style="${glow}" viewBox="0 0 100 100">
        <line x1="18" y1="18" x2="82" y2="82" stroke="${grad}" stroke-width="14" stroke-linecap="round"/>
        <line x1="82" y1="18" x2="18" y2="82" stroke="${grad}" stroke-width="14" stroke-linecap="round"/>
      </svg>`;
    }
    return `<svg class="piece-svg" style="${glow}" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="33" fill="none" stroke="${grad}" stroke-width="13"/>
    </svg>`;
  }

  if (skin.id === 'void') {
    if (player === 'X') {
      return `<svg class="piece-svg" style="${glow}" viewBox="0 0 100 100">
        <line x1="20" y1="20" x2="80" y2="80" stroke="${color}" stroke-width="12" stroke-linecap="round"/>
        <line x1="80" y1="20" x2="20" y2="80" stroke="${color}" stroke-width="12" stroke-linecap="round"/>
        <circle cx="50" cy="50" r="14" fill="none" stroke="#fff" stroke-width="3.5"/>
      </svg>`;
    }
    return `<svg class="piece-svg" style="${glow}" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="32" fill="none" stroke="${color}" stroke-width="10"/>
      <ellipse cx="50" cy="50" rx="40" ry="15" transform="rotate(-30 50 50)" fill="none" stroke="#fff" stroke-width="3"/>
    </svg>`;
  }

  // classic 預設
  if (player === 'X') {
    return `<svg class="piece-svg" style="${glow}" viewBox="0 0 100 100">
      <line x1="20" y1="20" x2="80" y2="80" stroke="${color}" stroke-width="13" stroke-linecap="round"/>
      <line x1="80" y1="20" x2="20" y2="80" stroke="${color}" stroke-width="13" stroke-linecap="round"/>
    </svg>`;
  }
  return `<svg class="piece-svg" style="${glow}" viewBox="0 0 100 100">
    <circle cx="50" cy="50" r="32" fill="none" stroke="${color}" stroke-width="13"/>
  </svg>`;
}

/** 標準 ELO 積分變化（K = 32，單場上限 ±35 以符合安全規則） */
export function calcEloDelta(myElo, oppElo, didWin) {
  const expected = 1 / (1 + Math.pow(10, (oppElo - myElo) / 400));
  const raw = Math.round(32 * ((didWin ? 1 : 0) - expected));
  return Math.max(-35, Math.min(35, raw === 0 ? (didWin ? 1 : -1) : raw));
}

export function getRankInfo(elo) {
  if (elo >= 1600) return { label: '宗師', color: '#f43f5e' };
  if (elo >= 1400) return { label: '鑽石', color: '#38bdf8' };
  if (elo >= 1200) return { label: '白金', color: '#34d399' };
  if (elo >= 1050) return { label: '黃金', color: '#facc15' };
  if (elo >= 900)  return { label: '白銀', color: '#cbd5e1' };
  return { label: '青銅', color: '#fb923c' };
}

export function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* =================================================================
   雲端帳號、交易式背包同步、排行榜 + 本地訪客無縫降級
   =================================================================
   要啟用雲端帳號與全球排行榜時，請將 Firebase 專案設定貼到下方即可。
   若留空，遊戲會自動以「本地訪客模式」完整運行所有造型與金幣功能。
   ================================================================= */
import { SKINS, EFFECTS, THEMES, REWARDS, calcEloDelta, todayKey } from './catalog.js';

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDKhsEig3W2IPNCCFR9BH09zPH7d1j191Y",
  authDomain: "ooxx-6110a.firebaseapp.com",
  projectId: "ooxx-6110a",
  storageBucket: "ooxx-6110a.firebasestorage.app",
  messagingSenderId: "1028717778465",
  appId: "1:1028717778465:web:4bad736c24ff107f17b560",
  measurementId: "G-SEPEFPFR4D"
};

const LOCAL_KEY = 'inf_ttt_profile_v2';

function createDefaultProfile(name = '') {
  return {
    name: name || `玩家${Math.floor(1000 + Math.random() * 9000)}`,
    coins: 100,
    elo: 1000,
    wins: 0,
    losses: 0,
    ownedSkins: ['classic'],
    ownedFx: ['spark'],
    ownedThemes: ['midnight'],
    equippedSkin: 'classic',
    equippedFx: 'spark',
    equippedTheme: 'midnight',
    lastDaily: ''
  };
}

function loadLocalProfile() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return createDefaultProfile();
    return { ...createDefaultProfile(), ...JSON.parse(raw) };
  } catch (_) {
    return createDefaultProfile();
  }
}

function saveLocalProfile(p) {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(p)); } catch (_) {}
}

export const Cloud = (() => {
  const hasConfig = Boolean(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);
  let fb = null; // 動態載入的 Firebase 模組與實例
  let user = null;
  let profile = loadLocalProfile();
  const listeners = new Set();

  function notify() {
    listeners.forEach(fn => {
      try { fn(profile, user); } catch (_) {}
    });
  }

  function subscribe(fn) {
    listeners.add(fn);
    fn(profile, user);
  }

  async function init() {
    if (!hasConfig) {
      notify();
      return;
    }
    try {
      const [appMod, authMod, fsMod] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'),
        import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js')
      ]);

      const app = appMod.initializeApp(FIREBASE_CONFIG);
      const auth = authMod.getAuth(app);
      const db = fsMod.getFirestore(app);
      fb = { auth, db, authMod, fsMod };

      authMod.onAuthStateChanged(auth, async (u) => {
        user = u;
        if (u) {
          await syncOrCreateCloudProfile(u);
        } else {
          profile = loadLocalProfile();
          notify();
        }
      });
    } catch (err) {
      console.warn('Firebase 載入失敗，自動切換本地模式:', err);
      notify();
    }
  }

  async function syncOrCreateCloudProfile(u) {
    const { doc, getDoc, setDoc } = fb.fsMod;
    const ref = doc(fb.db, 'users', u.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      profile = { ...createDefaultProfile(), ...snap.data() };
    } else {
      const baseName = (u.displayName || u.email?.split('@')[0] || '新玩家').slice(0, 12);
      const fresh = { ...createDefaultProfile(baseName), lastEarnAt: null };
      await setDoc(ref, fresh);
      profile = fresh;
    }
    notify();
  }

  function isCloudReady() { return Boolean(fb); }
  function isLoggedIn() { return Boolean(fb && user); }
  function getProfile() { return profile; }
  function getUser() { return user; }

  async function loginGoogle() {
    if (!fb) throw new Error('尚未設定 Firebase');
    const provider = new fb.authMod.GoogleAuthProvider();
    await fb.authMod.signInWithPopup(fb.auth, provider);
  }

  async function loginEmail(email, password) {
    if (!fb) throw new Error('尚未設定 Firebase');
    await fb.authMod.signInWithEmailAndPassword(fb.auth, email.trim(), password);
  }

  async function registerEmail(email, password) {
    if (!fb) throw new Error('尚未設定 Firebase');
    await fb.authMod.createUserWithEmailAndPassword(fb.auth, email.trim(), password);
  }

  async function logout() {
    if (!fb) return;
    await fb.authMod.signOut(fb.auth);
  }

  async function updateNickname(rawName) {
    const name = rawName.trim().slice(0, 12);
    if (!name) throw new Error('暱稱不能空白');
    profile = { ...profile, name };
    if (isLoggedIn()) {
      const { doc, updateDoc } = fb.fsMod;
      await updateDoc(doc(fb.db, 'users', user.uid), { name });
    } else {
      saveLocalProfile(profile);
    }
    notify();
  }

  async function claimDaily() {
    const today = todayKey();
    if (profile.lastDaily === today) {
      return { ok: false, msg: '今天已經簽到過囉！' };
    }
    if (isLoggedIn()) {
      const { doc, runTransaction, serverTimestamp } = fb.fsMod;
      const ref = doc(fb.db, 'users', user.uid);
      await runTransaction(fb.db, async (tx) => {
        const snap = await tx.get(ref);
        const cur = snap.data();
        if (cur.lastDaily === today) throw new Error('ALREADY_CLAIMED');
        const nextCoins = (cur.coins || 0) + REWARDS.DAILY_COINS;
        tx.update(ref, {
          coins: nextCoins,
          lastDaily: today,
          lastEarnAt: serverTimestamp()
        });
        profile = { ...profile, coins: nextCoins, lastDaily: today };
      });
    } else {
      profile = { ...profile, coins: profile.coins + REWARDS.DAILY_COINS, lastDaily: today };
      saveLocalProfile(profile);
    }
    notify();
    return { ok: true, coins: REWARDS.DAILY_COINS };
  }

  function resolveCatalog(type, id) {
    if (type === 'skins') return { item: SKINS.find(x => x.id === id), ownKey: 'ownedSkins', eqKey: 'equippedSkin' };
    if (type === 'effects') return { item: EFFECTS.find(x => x.id === id), ownKey: 'ownedFx', eqKey: 'equippedFx' };
    return { item: THEMES.find(x => x.id === id), ownKey: 'ownedThemes', eqKey: 'equippedTheme' };
  }

  async function buyItem(type, id) {
    const { item, ownKey, eqKey } = resolveCatalog(type, id);
    if (!item) throw new Error('找不到此商品');
    if (profile[ownKey].includes(id)) return equipItem(type, id);
    if (profile.coins < item.price) throw new Error('金幣不足');

    if (isLoggedIn()) {
      const { doc, runTransaction } = fb.fsMod;
      const ref = doc(fb.db, 'users', user.uid);
      await runTransaction(fb.db, async (tx) => {
        const snap = await tx.get(ref);
        const cur = snap.data();
        const owned = cur[ownKey] || [];
        if (owned.includes(id)) return;
        if ((cur.coins || 0) < item.price) throw new Error('金幣不足');
        const nextOwned = [...owned, id];
        const nextCoins = cur.coins - item.price;
        tx.update(ref, {
          coins: nextCoins,
          [ownKey]: nextOwned,
          [eqKey]: id
        });
        profile = { ...profile, coins: nextCoins, [ownKey]: nextOwned, [eqKey]: id };
      });
    } else {
      profile = {
        ...profile,
        coins: profile.coins - item.price,
        [ownKey]: [...profile[ownKey], id],
        [eqKey]: id
      };
      saveLocalProfile(profile);
    }
    notify();
    return item;
  }

  async function equipItem(type, id) {
    const { item, ownKey, eqKey } = resolveCatalog(type, id);
    if (!item || !profile[ownKey].includes(id)) throw new Error('尚未擁有此項目');
    profile = { ...profile, [eqKey]: id };
    if (isLoggedIn()) {
      const { doc, updateDoc } = fb.fsMod;
      await updateDoc(doc(fb.db, 'users', user.uid), { [eqKey]: id });
    } else {
      saveLocalProfile(profile);
    }
    notify();
    return item;
  }

  /** 對戰結算（發放金幣、更新勝敗與線上 ELO） */
  async function recordMatch({ mode, aiDiff, didWin, oppElo = 1000 }) {
    let coinDelta = 0;
    let eloDelta = 0;
    let winAdd = 0;
    let lossAdd = 0;

    if (mode === 'local') {
      coinDelta = REWARDS.LOCAL_WIN;
    } else if (mode === 'ai') {
      coinDelta = didWin ? (REWARDS.AI_WIN[aiDiff] || 15) : REWARDS.AI_LOSS;
      if (didWin) winAdd = 1; else lossAdd = 1;
    } else if (mode === 'online') {
      coinDelta = didWin ? REWARDS.ONLINE_WIN : REWARDS.ONLINE_LOSS;
      eloDelta = calcEloDelta(profile.elo, oppElo, didWin);
      if (didWin) winAdd = 1; else lossAdd = 1;
    }

    const nextElo = Math.max(100, Math.min(3500, profile.elo + eloDelta));

    if (isLoggedIn()) {
      try {
        const { doc, runTransaction, serverTimestamp } = fb.fsMod;
        const ref = doc(fb.db, 'users', user.uid);
        await runTransaction(fb.db, async (tx) => {
          const snap = await tx.get(ref);
          const cur = snap.data();
          const newCoins = (cur.coins || 0) + coinDelta;
          const newElo = Math.max(100, Math.min(3500, (cur.elo || 1000) + eloDelta));
          const newWins = (cur.wins || 0) + winAdd;
          const newLosses = (cur.losses || 0) + lossAdd;
          tx.update(ref, {
            coins: newCoins,
            elo: newElo,
            wins: newWins,
            losses: newLosses,
            lastEarnAt: serverTimestamp()
          });
          profile = { ...profile, coins: newCoins, elo: newElo, wins: newWins, losses: newLosses };
        });
      } catch (e) {
        // 若連續對戰觸發 5 秒防洗幣冷卻，不中斷遊玩體驗
        console.warn('結算寫入略過（可能觸發防刷冷卻）:', e);
        return { coinDelta: 0, eloDelta: 0, throttled: true };
      }
    } else {
      profile = {
        ...profile,
        coins: profile.coins + coinDelta,
        elo: nextElo,
        wins: profile.wins + winAdd,
        losses: profile.losses + lossAdd
      };
      saveLocalProfile(profile);
    }

    notify();
    return { coinDelta, eloDelta, throttled: false };
  }

  async function fetchLeaderboard() {
    if (!fb) {
      return {
        isCloud: false,
        rows: [{ id: 'me', name: profile.name, elo: profile.elo, wins: profile.wins, isMe: true }]
      };
    }
    const { collection, query, orderBy, limit, getDocs } = fb.fsMod;
    const q = query(collection(fb.db, 'users'), orderBy('elo', 'desc'), limit(20));
    const snap = await getDocs(q);
    const rows = [];
    snap.forEach(d => {
      const data = d.data();
      rows.push({
        id: d.id,
        name: data.name || '匿名玩家',
        elo: data.elo || 1000,
        wins: data.wins || 0,
        isMe: Boolean(user && d.id === user.uid)
      });
    });
    return { isCloud: true, rows };
  }

  return {
    init,
    subscribe,
    isCloudReady,
    isLoggedIn,
    getProfile,
    getUser,
    loginGoogle,
    loginEmail,
    registerEmail,
    logout,
    updateNickname,
    claimDaily,
    buyItem,
    equipItem,
    recordMatch,
    fetchLeaderboard
  };
})();

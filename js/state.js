(function (window) {
  const STORAGE_KEY = 'cekilis_app_state_v2';

  const defaultParticipants = [
    { id: '1', ticket: 101, firstName: 'Ahmet', lastName: 'Yılmaz', note: 'Yazılım', method: 'QR', time: '14:05' },
    { id: '2', ticket: 102, firstName: 'Zeynep', lastName: 'Kaya', note: 'Tasarım', method: 'QR', time: '14:08' },
    { id: '3', ticket: 103, firstName: 'Mehmet', lastName: 'Demir', note: 'Pazarlama', method: 'QR', time: '14:12' },
    { id: '4', ticket: 104, firstName: 'Elif', lastName: 'Şahin', note: 'İnsan Kaynakları', method: 'QR', time: '14:15' },
    { id: '5', ticket: 105, firstName: 'Can', lastName: 'Öztürk', note: 'Finans', method: 'Yönetici', time: '14:19' },
    { id: '6', ticket: 106, firstName: 'Selin', lastName: 'Arslan', note: 'Ürün', method: 'QR', time: '14:22' },
    { id: '7', ticket: 107, firstName: 'Burak', lastName: 'Çelik', note: 'Operasyon', method: 'QR', time: '14:26' },
    { id: '8', ticket: 108, firstName: 'Deniz', lastName: 'Aydın', note: 'Satış', method: 'Yönetici', time: '14:30' }
  ];

  const cfg = window.CEKILIS_CONFIG || {};
  const dbUrl = (cfg.firebaseDatabaseUrl || '').trim().replace(/\/+$/, '');
  const isRemote = /^https:\/\/.+/i.test(dbUrl);

  const state = {
    activeTab: 'lobby',
    eventTitle: 'Yılbaşı Büyük Çekilişi',
    prizeName: 'Sürpriz Büyük Ödül',
    customQrUrl: '',
    allowRepeatWinner: false,
    soundEnabled: true,
    adminPin: '1234',
    adminUnlocked: false,
    nextId: 9,
    nextTicket: 109,
    participants: isRemote ? [] : [...defaultParticipants],
    winners: [],
    isDrawing: false,
    isRemote,
    remoteConnected: false
  };

  function loadLocalState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.participants)) {
          Object.assign(state, parsed, { isDrawing: false, adminUnlocked: false });
        }
      }
    } catch (e) {}
  }

  function saveLocalState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        eventTitle: state.eventTitle,
        prizeName: state.prizeName,
        customQrUrl: state.customQrUrl,
        allowRepeatWinner: state.allowRepeatWinner,
        soundEnabled: state.soundEnabled,
        adminPin: state.adminPin,
        nextId: state.nextId,
        nextTicket: state.nextTicket,
        participants: state.participants,
        winners: state.winners
      }));
    } catch (e) {}
  }

  async function syncFromRemote() {
    if (!isRemote) return;
    try {
      const res = await fetch(`${dbUrl}/cekilis.json?t=${Date.now()}`);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      state.remoteConnected = true;
      if (data && typeof data === 'object') {
        if (data.settings) {
          state.eventTitle = data.settings.eventTitle || state.eventTitle;
          state.prizeName = data.settings.prizeName || state.prizeName;
          state.customQrUrl = data.settings.customQrUrl || '';
          state.allowRepeatWinner = Boolean(data.settings.allowRepeatWinner);
          if (data.settings.adminPin) state.adminPin = String(data.settings.adminPin);
        }
        const pObj = data.participants || {};
        const list = Object.keys(pObj).map(key => ({
          ...pObj[key],
          id: key
        }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        state.participants = list;

        const wObj = data.winners || {};
        const wList = Object.keys(wObj).map(key => ({
          ...wObj[key],
          winKey: key
        }));
        wList.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        state.winners = wList;
      } else {
        state.participants = [];
        state.winners = [];
      }
      if (window.CekilisApp && window.CekilisApp.renderAll) {
        window.CekilisApp.renderAll();
      }
    } catch (e) {
      state.remoteConnected = false;
    }
  }

  async function remoteAddParticipant(pData) {
    if (!isRemote) return null;
    const res = await fetch(`${dbUrl}/cekilis/participants.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...pData, createdAt: Date.now() })
    });
    if (!res.ok) throw new Error('Kayıt sunucuya gönderilemedi');
    const out = await res.json();
    await syncFromRemote();
    return out && out.name ? out.name : null;
  }

  async function remoteRemoveParticipant(id) {
    if (!isRemote) return;
    await fetch(`${dbUrl}/cekilis/participants/${encodeURIComponent(id)}.json`, { method: 'DELETE' });
    await syncFromRemote();
  }

  async function remoteUpdateParticipant(id, patch) {
    if (!isRemote) return;
    await fetch(`${dbUrl}/cekilis/participants/${encodeURIComponent(id)}.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch)
    });
    await syncFromRemote();
  }

  async function remoteSaveSettings() {
    if (!isRemote) return;
    await fetch(`${dbUrl}/cekilis/settings.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventTitle: state.eventTitle,
        prizeName: state.prizeName,
        customQrUrl: state.customQrUrl,
        allowRepeatWinner: state.allowRepeatWinner,
        adminPin: state.adminPin
      })
    });
  }

  async function remoteAddWinner(winnerObj) {
    if (!isRemote) return;
    await fetch(`${dbUrl}/cekilis/winners.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...winnerObj, createdAt: Date.now() })
    });
    await syncFromRemote();
  }

  async function remoteClearWinners() {
    if (!isRemote) return;
    await fetch(`${dbUrl}/cekilis/winners.json`, { method: 'DELETE' });
    await syncFromRemote();
  }

  async function remoteClearAll() {
    if (!isRemote) return;
    await fetch(`${dbUrl}/cekilis/participants.json`, { method: 'DELETE' });
    await fetch(`${dbUrl}/cekilis/winners.json`, { method: 'DELETE' });
    await syncFromRemote();
  }

  function loadState() {
    if (!isRemote) {
      loadLocalState();
    } else {
      syncFromRemote();
      setInterval(syncFromRemote, 2500);
    }
    if (window.location.hash === '#checkin') {
      state.activeTab = 'checkin';
    }
  }

  function saveState() {
    if (!isRemote) {
      saveLocalState();
    } else {
      remoteSaveSettings().catch(() => {});
    }
  }

  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = 'sine', gainVal = 0.08) {
    if (!state.soundEnabled) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  function playFanfare() {
    if (!state.soundEnabled) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => playTone(n, 0.35, 'triangle', 0.12), idx * 110);
    });
  }

  function esc(str) {
    const d = document.createElement('div');
    d.textContent = str || '';
    return d.innerHTML;
  }

  function getCurrentTime() {
    return new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  }

  function getEligibleParticipants() {
    if (state.allowRepeatWinner) return [...state.participants];
    const winnerIds = new Set(state.winners.map(w => String(w.id)));
    return state.participants.filter(p => !winnerIds.has(String(p.id)));
  }

  function showToast(message, type = 'info', undoCallback = null) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type} animate-pop`;
    const span = document.createElement('span');
    span.textContent = message;
    toast.appendChild(span);

    if (undoCallback) {
      const undoBtn = document.createElement('button');
      undoBtn.textContent = 'Geri Al';
      undoBtn.className = 'btn btn-secondary btn-sm';
      undoBtn.addEventListener('click', () => {
        undoCallback();
        toast.remove();
      });
      toast.appendChild(undoBtn);
    }

    container.appendChild(toast);
    setTimeout(() => {
      if (toast.parentNode) toast.remove();
    }, 4000);
  }

  window.CekilisStore = {
    state,
    loadState,
    saveState,
    syncFromRemote,
    remoteAddParticipant,
    remoteRemoveParticipant,
    remoteUpdateParticipant,
    remoteAddWinner,
    remoteClearWinners,
    remoteClearAll,
    playTone,
    playFanfare,
    esc,
    getCurrentTime,
    getEligibleParticipants,
    showToast
  };
})(window);

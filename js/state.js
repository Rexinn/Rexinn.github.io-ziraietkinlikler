(function (window) {
  const STORAGE_KEY = 'cekilis_app_state_v2';

  const defaultParticipants = [
    { id: 1, ticket: 101, firstName: 'Ahmet', lastName: 'Yılmaz', note: 'Yazılım', method: 'QR', time: '14:05' },
    { id: 2, ticket: 102, firstName: 'Zeynep', lastName: 'Kaya', note: 'Tasarım', method: 'QR', time: '14:08' },
    { id: 3, ticket: 103, firstName: 'Mehmet', lastName: 'Demir', note: 'Pazarlama', method: 'QR', time: '14:12' },
    { id: 4, ticket: 104, firstName: 'Elif', lastName: 'Şahin', note: 'İnsan Kaynakları', method: 'QR', time: '14:15' },
    { id: 5, ticket: 105, firstName: 'Can', lastName: 'Öztürk', note: 'Finans', method: 'Yönetici', time: '14:19' },
    { id: 6, ticket: 106, firstName: 'Selin', lastName: 'Arslan', note: 'Ürün', method: 'QR', time: '14:22' },
    { id: 7, ticket: 107, firstName: 'Burak', lastName: 'Çelik', note: 'Operasyon', method: 'QR', time: '14:26' },
    { id: 8, ticket: 108, firstName: 'Deniz', lastName: 'Aydın', note: 'Satış', method: 'Yönetici', time: '14:30' }
  ];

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
    participants: [...defaultParticipants],
    winners: [],
    isDrawing: false
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.participants)) {
          Object.assign(state, parsed, { isDrawing: false, adminUnlocked: false });
        }
      }
    } catch (e) {}
    if (window.location.hash === '#checkin') {
      state.activeTab = 'checkin';
    }
  }

  function saveState() {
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
    const winnerIds = new Set(state.winners.map(w => w.id));
    return state.participants.filter(p => !winnerIds.has(p.id));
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
    playTone,
    playFanfare,
    esc,
    getCurrentTime,
    getEligibleParticipants,
    showToast
  };
})(window);

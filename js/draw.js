(function (window) {
  let drawTimer = null;

  function triggerConfetti() {
    if (typeof window.confetti === 'function') {
      window.confetti({ particleCount: 110, spread: 75, origin: { y: 0.6 } });
      setTimeout(() => window.confetti({ particleCount: 70, angle: 60, spread: 55, origin: { x: 0 } }), 250);
      setTimeout(() => window.confetti({ particleCount: 70, angle: 120, spread: 55, origin: { x: 1 } }), 400);
    }
  }

  function runSuspenseDraw(isBackup = false) {
    const { state, getEligibleParticipants, showToast, playTone } = window.CekilisStore;
    if (!state.adminUnlocked) {
      showToast('Çekilişi yalnızca Yönetim Panelinden yönetici başlatabilir.', 'error');
      return;
    }
    const eligible = getEligibleParticipants();
    if (eligible.length === 0 || state.isDrawing) {
      showToast('Çekiliş için uygun katılımcı bulunmuyor.', 'error');
      return;
    }

    if (drawTimer) clearTimeout(drawTimer);
    state.isDrawing = true;
    document.getElementById('startDrawBtn').disabled = true;
    document.getElementById('startBackupDrawBtn').disabled = true;
    const adminDrawBtn = document.getElementById('adminStartDrawBtn');
    const adminBackupBtn = document.getElementById('adminStartBackupBtn');
    if (adminDrawBtn) adminDrawBtn.disabled = true;
    if (adminBackupBtn) adminBackupBtn.disabled = true;

    const durationSec = parseInt(document.getElementById('suspenseSelect').value, 10) || 8;
    const spotlightBox = document.getElementById('spotlightBox');
    const countdownEl = document.getElementById('countdownNumber');
    const ticketTagEl = document.getElementById('rollingTicketTag');
    const nameEl = document.getElementById('rollingNameDisplay');
    const subtextEl = document.getElementById('rollingSubtext');
    const statusText = document.getElementById('drawStatusText');
    const progressWrap = document.getElementById('suspenseProgressWrap');

    spotlightBox.classList.remove('glow-amber', 'winner-state');
    spotlightBox.classList.add('active-roll');
    ticketTagEl.classList.add('hidden');
    nameEl.classList.add('hidden');
    subtextEl.classList.add('hidden');
    countdownEl.classList.remove('hidden');
    progressWrap.classList.add('hidden');

    let count = 3;
    countdownEl.textContent = count;
    statusText.textContent = isBackup ? 'Yedek talihli için geri sayım...' : 'Geri sayım başladı...';
    playTone(440, 0.15, 'sine', 0.1);

    const countInterval = setInterval(() => {
      count--;
      if (count > 0) {
        countdownEl.textContent = count;
        playTone(440 + (3 - count) * 80, 0.15, 'sine', 0.1);
      } else {
        clearInterval(countInterval);
        countdownEl.classList.add('hidden');
        nameEl.classList.remove('hidden');
        ticketTagEl.classList.remove('hidden');
        subtextEl.classList.remove('hidden');
        progressWrap.classList.remove('hidden');
        startRollingPhase(eligible, durationSec, isBackup);
      }
    }, 850);
  }

  function startRollingPhase(eligible, durationSec, isBackup) {
    const { playTone } = window.CekilisStore;
    const nameEl = document.getElementById('rollingNameDisplay');
    const ticketTagEl = document.getElementById('rollingTicketTag');
    const subtextEl = document.getElementById('rollingSubtext');
    const statusText = document.getElementById('drawStatusText');
    const progressBar = document.getElementById('suspenseProgressBar');
    const phaseText = document.getElementById('suspensePhaseText');

    const arr = new Uint32Array(1);
    let winnerIdx;
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
      winnerIdx = arr[0] % eligible.length;
    } else {
      winnerIdx = Math.floor(Math.random() * eligible.length);
    }
    const winner = eligible[winnerIdx];

    const totalMs = durationSec * 1000;
    const startTime = Date.now();
    let lastIdx = -1;

    statusText.textContent = isBackup ? 'Yedek talihli aranıyor...' : 'Heyecan dorukta! Kazanan aranıyor...';
    subtextEl.textContent = 'İsimler hızla dönüyor, birazdan yavaşlayacak...';

    function step() {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(1, elapsed / totalMs);
      progressBar.style.width = `${Math.round(progress * 100)}%`;

      if (progress < 0.4) {
        phaseText.textContent = 'İsimler karıştırılıyor...';
      } else if (progress < 0.75) {
        phaseText.textContent = 'Eleme hızlanıyor, heyecan artıyor!';
        subtextEl.textContent = 'Kim kazanacak? Son saniyelere giriliyor...';
      } else {
        phaseText.textContent = 'Son saniyeler... Nefesler tutuldu!';
        subtextEl.textContent = 'Az kaldı, sonuç açıklanmak üzere!';
      }

      if (progress < 1) {
        let randIdx = Math.floor(Math.random() * eligible.length);
        if (eligible.length > 1 && randIdx === lastIdx) {
          randIdx = (randIdx + 1) % eligible.length;
        }
        lastIdx = randIdx;
        const current = eligible[randIdx];
        ticketTagEl.textContent = `#${current.ticket}`;
        nameEl.textContent = `${current.firstName} ${current.lastName}`;
        playTone(300 + progress * 420, 0.05, 'triangle', 0.05);
        const delay = 55 + Math.pow(progress, 2.4) * 340;
        drawTimer = setTimeout(step, delay);
      } else {
        phaseText.textContent = isBackup ? 'Ve yedek talihli...' : 'Ve kazanan...';
        statusText.textContent = 'Sonuç belirleniyor!';
        drawTimer = setTimeout(() => revealWinner(winner, isBackup), 850);
      }
    }

    step();
  }

  function revealWinner(winner, isBackup) {
    const { state, saveState, remoteAddWinner, playFanfare, getCurrentTime } = window.CekilisStore;
    const spotlightBox = document.getElementById('spotlightBox');
    const ticketTagEl = document.getElementById('rollingTicketTag');
    const nameEl = document.getElementById('rollingNameDisplay');
    const subtextEl = document.getElementById('rollingSubtext');
    const statusText = document.getElementById('drawStatusText');
    const progressWrap = document.getElementById('suspenseProgressWrap');

    spotlightBox.classList.remove('active-roll');
    spotlightBox.classList.add('winner-state', 'glow-amber');
    ticketTagEl.textContent = isBackup ? `YEDEK TALİHLİ #${winner.ticket}` : `KAZANAN BİLET #${winner.ticket}`;
    nameEl.textContent = `${winner.firstName} ${winner.lastName}`;
    nameEl.classList.add('animate-pop');
    subtextEl.textContent = isBackup
      ? `Yedek talihli olarak "${state.prizeName}" için seçildi.`
      : `Tebrikler! "${state.prizeName}" ödülünün sahibi oldu!`;
    statusText.textContent = isBackup ? 'Yedek Talihli Açıklandı!' : 'Tebrikler! Kazanan Açıklandı!';
    progressWrap.classList.add('hidden');

    const winnerObj = {
      id: winner.id,
      ticket: winner.ticket,
      fullName: `${winner.firstName} ${winner.lastName}`,
      prize: state.prizeName,
      isBackup,
      drawnAt: getCurrentTime()
    };

    state.winners.unshift(winnerObj);
    state.isDrawing = false;
    if (state.isRemote) {
      remoteAddWinner(winnerObj).catch(() => {});
    } else {
      saveState();
    }
    window.CekilisApp.renderAll();
    playFanfare();
    triggerConfetti();
  }

  window.CekilisDraw = { runSuspenseDraw };
})(window);

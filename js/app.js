(function (window) {
  const {
    state, loadState, saveState,
    remoteAddParticipant, remoteRemoveParticipant, remoteUpdateParticipant,
    remoteClearWinners, remoteClearAll,
    playTone, esc, getCurrentTime, getEligibleParticipants, showToast
  } = window.CekilisStore;

  async function addParticipant(firstName, lastName, note, method) {
    const fn = firstName.trim();
    const ln = lastName.trim();
    if (!fn || !ln) return null;

    const duplicate = state.participants.some(
      p => p.firstName.toLowerCase() === fn.toLowerCase() && p.lastName.toLowerCase() === ln.toLowerCase()
    );
    if (duplicate) {
      showToast(`${fn} ${ln} zaten listede, yine de yeni bilet eklendi.`, 'info');
    }

    const ticketNum = state.isRemote
      ? Math.floor(100 + Math.random() * 899)
      : state.nextTicket++;

    const pData = {
      ticket: ticketNum,
      firstName: fn,
      lastName: ln,
      note: (note || '').trim(),
      method: method || 'QR',
      time: getCurrentTime()
    };

    if (state.isRemote) {
      try {
        const key = await remoteAddParticipant(pData);
        renderAll();
        return { ...pData, id: key || String(Date.now()) };
      } catch (err) {
        showToast('Sunucuya bağlanılamadı. Firebase adresini kontrol edin.', 'error');
        return null;
      }
    }

    const p = { id: String(state.nextId++), ...pData };
    state.participants.unshift(p);
    saveState();
    renderAll();
    return p;
  }

  async function removeParticipant(id) {
    const idx = state.participants.findIndex(p => String(p.id) === String(id));
    if (idx === -1) return;
    const removed = state.participants[idx];

    if (state.isRemote) {
      await remoteRemoveParticipant(id);
      renderAll();
      showToast(`${removed.firstName} ${removed.lastName} sunucudan silindi.`, 'info');
      return;
    }

    state.participants.splice(idx, 1);
    saveState();
    renderAll();
    showToast(`${removed.firstName} ${removed.lastName} çıkarıldı.`, 'info', () => {
      state.participants.splice(idx, 0, removed);
      saveState();
      renderAll();
    });
  }

  let pendingProtectedTab = 'admin';
  const MY_TICKETS_KEY = 'cekilis_my_tickets_v1';
  let lastSeenWinnerKey = null;
  let hasInitialWinnerSync = false;
  let celebratedMyWinKeys = new Set();

  function getMyTickets() {
    try {
      const raw = localStorage.getItem(MY_TICKETS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveMyTicket(ticketInfo) {
    try {
      const arr = getMyTickets();
      arr.push({
        id: String(ticketInfo.id),
        ticket: Number(ticketInfo.ticket),
        fullName: `${ticketInfo.firstName} ${ticketInfo.lastName}`
      });
      localStorage.setItem(MY_TICKETS_KEY, JSON.stringify(arr.slice(-10)));
    } catch (e) {}
  }


  function initScratchCard() {
    const canvas = document.getElementById('ticketScratchCanvas');
    const quickBtn = document.getElementById('revealTicketNowBtn');
    if (!canvas) return;

    const wrap = canvas.parentElement;
    const rect = wrap.getBoundingClientRect();
    const w = Math.max(112, Math.round(rect.width || 112));
    const h = Math.max(40, Math.round(rect.height || 40));
    canvas.width = w;
    canvas.height = h;
    canvas.classList.remove('revealed');
    if (quickBtn) quickBtn.style.visibility = 'visible';

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Metallic gold-silver foil gradient
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#94a3b8');
    grad.addColorStop(0.35, '#e2e8f0');
    grad.addColorStop(0.65, '#cbd5e1');
    grad.addColorStop(1, '#64748b');
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle sparkle stripes
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    for (let i = -h; i < w; i += 14) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 6, 0);
      ctx.lineTo(i - 10, h);
      ctx.lineTo(i - 16, h);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KAZIYIN ✨', w / 2, h / 2);

    let isDown = false;
    let revealed = false;

    function finishReveal() {
      if (revealed) return;
      revealed = true;
      canvas.classList.add('revealed');
      if (quickBtn) quickBtn.style.visibility = 'hidden';
      playTone(880, 0.22, 'triangle', 0.12);
      if (typeof window.confetti === 'function') {
        window.confetti({ particleCount: 40, spread: 55, origin: { y: 0.65 } });
      }
    }

    function scratchAt(clientX, clientY) {
      if (revealed) return;
      const r = canvas.getBoundingClientRect();
      const x = ((clientX - r.left) / r.width) * w;
      const y = ((clientY - r.top) / r.height) * h;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();

      // Check cleared percentage
      const img = ctx.getImageData(0, 0, w, h).data;
      let cleared = 0;
      const total = w * h;
      for (let i = 3; i < img.length; i += 16) {
        if (img[i] < 128) cleared++;
      }
      if (cleared / (total / 4) > 0.38) {
        finishReveal();
      }
    }

    canvas.onpointerdown = (e) => {
      isDown = true;
      scratchAt(e.clientX, e.clientY);
    };
    canvas.onpointermove = (e) => {
      if (!isDown) return;
      scratchAt(e.clientX, e.clientY);
    };
    window.addEventListener('pointerup', () => { isDown = false; });
    canvas.ontouchstart = (e) => {
      isDown = true;
      if (e.touches[0]) scratchAt(e.touches[0].clientX, e.touches[0].clientY);
    };
    canvas.ontouchmove = (e) => {
      if (!isDown) return;
      e.preventDefault();
      if (e.touches[0]) scratchAt(e.touches[0].clientX, e.touches[0].clientY);
    };
    canvas.ontouchend = () => { isDown = false; };

    if (quickBtn) {
      quickBtn.onclick = finishReveal;
    }
  }

  function renderBarcodeSvg(seedValue) {
    const svg = document.getElementById('ticketBarcodeSvg');
    if (!svg) return;
    let seed = Math.abs(Number(seedValue) || 1234) + 17;
    let x = 4;
    let bars = '';
    while (x < 236) {
      seed = (seed * 9301 + 49297) % 233280;
      const w = (seed % 3) + 1.5;
      const gap = ((seed >> 2) % 3) + 1.5;
      if (x + w <= 236) {
        bars += `<rect x="${x.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="28" fill="#1c1917" rx="0.5"/>`;
      }
      x += w + gap;
    }
    svg.innerHTML = bars;
  }

  function checkAndShowPersonalWinner(latest, latestKey) {
    if (celebratedMyWinKeys.has(latestKey)) return;
    const myTickets = getMyTickets();
    const isMine = myTickets.some(t =>
      (latest.id && String(t.id) === String(latest.id)) ||
      (Number(t.ticket) === Number(latest.ticket) && t.fullName.toLowerCase() === String(latest.fullName || '').toLowerCase())
    );
    if (!isMine) return;

    celebratedMyWinKeys.add(latestKey);
    const overlay = document.getElementById('personalWinnerOverlay');
    if (!overlay) return;
    document.getElementById('personalWinnerTitle').textContent = latest.isBackup ? 'YEDEK TALİHLİSİNİZ!' : 'KAZANDINIZ!';
    document.getElementById('personalWinnerSub').textContent = latest.isBackup
      ? `Yedek talihli olarak "${latest.prize || state.prizeName}" için seçildiniz! Hazırda bekleyin.`
      : `Tebrikler ${latest.fullName}! "${latest.prize || state.prizeName}" ödülü sizin. Lütfen sahneye gelin!`;
    document.getElementById('personalWinnerTicket').textContent = `BİLET #${latest.ticket}`;
    overlay.classList.remove('hidden');

    if (typeof window.CekilisStore.playFanfare === 'function') {
      window.CekilisStore.playFanfare();
    }
    if (typeof window.confetti === 'function') {
      window.confetti({ particleCount: 140, spread: 85, origin: { y: 0.55 } });
      setTimeout(() => window.confetti({ particleCount: 90, spread: 100, origin: { y: 0.4 } }), 350);
    }
  }

  function openAdminPinModal(targetTab = 'admin') {
    pendingProtectedTab = targetTab;
    document.getElementById('adminPinError').classList.add('hidden');
    document.getElementById('adminPinInput').value = '';
    document.getElementById('adminPinModal').classList.remove('hidden');
    setTimeout(() => document.getElementById('adminPinInput').focus(), 50);
  }

  function setActiveTab(tabName) {
    if (state.isDrawing && tabName !== 'draw') {
      showToast('Çekiliş devam ederken sekme değiştirilemez.', 'error');
      return;
    }
    if ((tabName === 'admin' || tabName === 'draw') && !state.adminUnlocked) {
      openAdminPinModal(tabName);
      return;
    }
    state.activeTab = tabName;
    document.querySelectorAll('.tab-panel').forEach(el => {
      el.classList.toggle('hidden', el.id !== `tab-${tabName}`);
    });
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
  }

  function renderAll() {
    const total = state.participants.length;
    const qrCount = state.participants.filter(p => p.method === 'QR').length;
    const manualCount = total - qrCount;
    const eligible = getEligibleParticipants();

    document.getElementById('headerEventTitle').textContent = state.eventTitle;
    document.getElementById('modalEventTitle').textContent = state.eventTitle;
    document.getElementById('checkinEventSubtitle').textContent = state.eventTitle;
    document.getElementById('headerCountText').textContent = `${total} Katılımcı`;
    document.getElementById('lobbyCountBadge').textContent = total;
    document.getElementById('checkinTotalCount').textContent = total;
    document.getElementById('modalParticipantCount').textContent = total;
    document.getElementById('lobbyPrizeName').textContent = state.prizeName;
    document.getElementById('drawPrizeDisplay').textContent = state.prizeName;
    document.getElementById('drawEligibleCount').textContent = `${eligible.length} Kişi`;

    const modeBadge = document.getElementById('syncModeText');
    if (modeBadge) {
      if (state.isRemote) {
        modeBadge.textContent = state.remoteConnected ? 'Sunucu Bağlı (Canlı)' : 'Sunucuya Bağlanıyor...';
      } else {
        modeBadge.textContent = 'Yerel Mod (Tek Cihaz)';
      }
    }

    document.getElementById('adminStatTotal').textContent = total;
    document.getElementById('adminStatQr').textContent = qrCount;
    document.getElementById('adminStatManual').textContent = manualCount;
    document.getElementById('adminStatWinners').textContent = state.winners.length;
    document.getElementById('adminTableCountBadge').textContent = total;

    const titleInput = document.getElementById('settingEventTitle');
    if (document.activeElement !== titleInput) titleInput.value = state.eventTitle;
    const prizeInput = document.getElementById('settingPrizeName');
    if (document.activeElement !== prizeInput) prizeInput.value = state.prizeName;
    const qrUrlInput = document.getElementById('settingCustomQrUrl');
    if (document.activeElement !== qrUrlInput) qrUrlInput.value = state.customQrUrl || '';
    const pinInput = document.getElementById('settingAdminPin');
    if (document.activeElement !== pinInput) pinInput.value = state.adminPin;
    document.getElementById('settingAllowRepeat').checked = state.allowRepeatWinner;

    document.getElementById('soundLabel').textContent = state.soundEnabled ? 'Ses Açık' : 'Ses Kapalı';
    document.getElementById('soundIconOn').classList.toggle('hidden', !state.soundEnabled);
    document.getElementById('soundIconOff').classList.toggle('hidden', state.soundEnabled);

    const lobbySearch = document.getElementById('lobbySearchInput').value.trim().toLowerCase();
    const lobbyFiltered = state.participants.filter(p =>
      `${p.firstName} ${p.lastName} ${p.ticket}`.toLowerCase().includes(lobbySearch)
    );
    const lobbyGrid = document.getElementById('lobbyParticipantsGrid');
    if (lobbyFiltered.length === 0) {
      lobbyGrid.innerHTML = `<div style="grid-column: 1/-1; padding: 40px 0; text-align: center; color: #64748b; font-size: 13px;">${total === 0 ? 'Henüz katılımcı yok. QR kodu okutarak ilk kaydı oluşturun!' : 'Aramanızla eşleşen katılımcı bulunamadı.'}</div>`;
    } else {
      lobbyGrid.innerHTML = lobbyFiltered.map(p => `
        <div class="p-card">
          <div class="p-card-left">
            <div class="p-ticket">#${p.ticket}</div>
            <div style="min-width: 0;">
              <p class="p-name">${esc(p.firstName)} ${esc(p.lastName)}</p>
              <p class="p-meta">${p.note ? esc(p.note) + ' • ' : ''}${esc(p.time)}</p>
            </div>
          </div>
          <span class="${p.method === 'QR' ? 'badge-qr' : 'badge-manual'}">${esc(p.method)}</span>
        </div>
      `).join('');
    }

    const adminSearch = document.getElementById('adminSearchInput').value.trim().toLowerCase();
    const adminFiltered = state.participants.filter(p =>
      `${p.firstName} ${p.lastName} ${p.note} ${p.ticket}`.toLowerCase().includes(adminSearch)
    );
    const tbody = document.getElementById('adminTableBody');
    if (adminFiltered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-center" style="padding: 36px; color: #64748b;">${total === 0 ? 'Katılımcı listesi boş.' : 'Eşleşen katılımcı bulunamadı.'}</td></tr>`;
    } else {
      tbody.innerHTML = adminFiltered.map(p => `
        <tr>
          <td style="font-weight: 800; color: var(--indigo-light);">#${p.ticket}</td>
          <td>
            <div style="font-weight: 700; color: #fff;">${esc(p.firstName)} ${esc(p.lastName)}</div>
            ${p.note ? `<div style="font-size: 11px; color: var(--muted);">${esc(p.note)}</div>` : ''}
          </td>
          <td><span class="${p.method === 'QR' ? 'badge-qr' : 'badge-manual'}">${esc(p.method)}</span></td>
          <td style="color: var(--muted);">${esc(p.time)}</td>
          <td class="text-right" style="white-space: nowrap;">
            <button data-action="edit" data-id="${esc(String(p.id))}" class="btn btn-secondary btn-sm" style="margin-right: 4px;">Düzenle</button>
            <button data-action="remove" data-id="${esc(String(p.id))}" class="btn btn-danger-soft btn-sm">Çıkar</button>
          </td>
        </tr>
      `).join('');
    }

    // Live Winner Broadcast Banner on Lobby (all devices)
    const liveBanner = document.getElementById('liveWinnerBanner');
    if (liveBanner) {
      if (state.winners.length === 0) {
        liveBanner.classList.add('hidden');
        lastSeenWinnerKey = null;
        hasInitialWinnerSync = true;
      } else {
        const latest = state.winners[0];
        const latestKey = String(latest.winKey || latest.createdAt || `${latest.id}-${latest.ticket}`);
        document.getElementById('liveWinnerBadge').textContent = latest.isBackup
          ? 'Yedek Talihli Açıklandı'
          : 'Tebrikler! Kazanan Açıklandı';
        document.getElementById('liveWinnerName').textContent = latest.fullName || '';
        document.getElementById('liveWinnerMeta').textContent = `Bilet #${latest.ticket} • ${latest.prize || state.prizeName} • ${latest.drawnAt || ''}`;

        const historyEl = document.getElementById('liveWinnerHistory');
        if (historyEl) {
          if (state.winners.length > 1) {
            historyEl.classList.remove('hidden');
            historyEl.innerHTML = state.winners.slice(1).map((w, idx) => `
              <span class="live-winner-chip">
                <strong style="color: ${w.isBackup ? '#a5b4fc' : '#fcd34d'};">${w.isBackup ? 'Yedek' : (state.winners.length - 1 - idx) + '.'}</strong>
                <span>${esc(w.fullName)}</span>
                <span style="color: #94a3b8;">#${w.ticket}</span>
              </span>
            `).join('');
          } else {
            historyEl.classList.add('hidden');
            historyEl.innerHTML = '';
          }
        }

        const wasHidden = liveBanner.classList.contains('hidden');
        liveBanner.classList.remove('hidden');

        if (hasInitialWinnerSync && lastSeenWinnerKey !== latestKey && state.activeTab !== 'draw') {
          if (typeof window.confetti === 'function') {
            window.confetti({ particleCount: 90, spread: 70, origin: { y: 0.5 } });
          }
          showToast(`Kazanan: ${latest.fullName} (#${latest.ticket})`, 'success');
          checkAndShowPersonalWinner(latest, latestKey);
        } else if (wasHidden && !hasInitialWinnerSync) {
          // Do not fire surprise confetti on initial page load
        }
        lastSeenWinnerKey = latestKey;
        hasInitialWinnerSync = true;
      }
    }

    document.getElementById('winnersCountBadge').textContent = state.winners.length;
    document.getElementById('clearWinnersBtn').classList.toggle('hidden', state.winners.length === 0);
    const winnersBox = document.getElementById('winnersListContainer');
    if (state.winners.length === 0) {
      winnersBox.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: #64748b; font-size: 13px; padding: 16px 0;">Henüz kazanan belirlenmedi.</p>`;
    } else {
      winnersBox.innerHTML = state.winners.map((w, i) => `
        <div style="padding: 14px; border-radius: 14px; background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(251, 191, 36, 0.3); display: flex; align-items: center; gap: 12px;">
          <div style="width: 38px; height: 38px; border-radius: 10px; background: ${w.isBackup ? '#6366f1' : '#fbbf24'}; color: ${w.isBackup ? '#fff' : '#090d16'}; font-weight: 900; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">${w.isBackup ? 'Y' : (state.winners.length - i) + '.'}</div>
          <div style="min-width: 0;">
            <p style="font-size: 14px; font-weight: 800; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${esc(w.fullName)}</p>
            <p style="font-size: 12px; color: var(--amber-light);">#${w.ticket} • ${esc(w.prize)} ${w.isBackup ? '<span class="badge-backup">Yedek</span>' : ''}</p>
            <p style="font-size: 11px; color: var(--muted);">${esc(w.drawnAt)}</p>
          </div>
        </div>
      `).join('');
    }

    document.getElementById('startDrawBtn').disabled = state.isDrawing || eligible.length === 0;
    document.getElementById('startBackupDrawBtn').disabled = state.isDrawing || eligible.length === 0;
  }

  function bindEvents() {
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
    });

    document.getElementById('soundToggleBtn').addEventListener('click', () => {
      state.soundEnabled = !state.soundEnabled;
      saveState();
      renderAll();
    });

    document.getElementById('simulateScanBtn').addEventListener('click', () => setActiveTab('checkin'));
    document.getElementById('goToDrawFromLobby').addEventListener('click', () => setActiveTab('draw'));

    document.getElementById('fullscreenQrBtn').addEventListener('click', () => {
      document.getElementById('qrModal').classList.remove('hidden');
    });
    document.getElementById('closeQrModalBtn').addEventListener('click', () => {
      document.getElementById('qrModal').classList.add('hidden');
    });

    document.getElementById('lobbySearchInput').addEventListener('input', renderAll);
    document.getElementById('adminSearchInput').addEventListener('input', renderAll);

    document.getElementById('checkinForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fn = document.getElementById('checkinFirstName').value;
      const ln = document.getElementById('checkinLastName').value;
      const note = document.getElementById('checkinNote').value;
      const p = await addParticipant(fn, ln, note, 'QR');
      if (!p) return;

      document.getElementById('checkinForm').classList.add('hidden');
      document.getElementById('checkinSuccessCard').classList.remove('hidden');
      saveMyTicket(p);
      const tTitle = document.getElementById('ticketEventTitle');
      if (tTitle) tTitle.textContent = state.eventTitle;
      document.getElementById('ticketHolderName').textContent = `${p.firstName} ${p.lastName}`;
      document.getElementById('ticketNumberDisplay').textContent = `#${p.ticket}`;
      renderBarcodeSvg(p.ticket);
      initScratchCard();
      requestAnimationFrame(initScratchCard);
      playTone(660, 0.2, 'triangle', 0.1);
      showToast(`${p.firstName} ${p.lastName} çekilişe katıldı!`, 'success');
    });

    document.getElementById('checkinAnotherBtn').addEventListener('click', () => {
      document.getElementById('checkinForm').reset();
      document.getElementById('checkinSuccessCard').classList.add('hidden');
      document.getElementById('checkinForm').classList.remove('hidden');
    });

    document.getElementById('checkinViewListBtn').addEventListener('click', () => {
      document.getElementById('checkinForm').reset();
      document.getElementById('checkinSuccessCard').classList.add('hidden');
      document.getElementById('checkinForm').classList.remove('hidden');
      setActiveTab('lobby');
    });

    document.getElementById('adminAddForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fn = document.getElementById('adminAddFirstName').value;
      const ln = document.getElementById('adminAddLastName').value;
      const note = document.getElementById('adminAddNote').value;
      const p = await addParticipant(fn, ln, note, 'Yönetici');
      if (!p) return;
      e.target.reset();
      showToast(`${p.firstName} ${p.lastName} listeye eklendi.`, 'success');
    });

    document.getElementById('adminTableBody').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const id = btn.dataset.id;
      const action = btn.dataset.action;
      if (action === 'remove') {
        removeParticipant(id);
      } else if (action === 'edit') {
        const p = state.participants.find(item => String(item.id) === String(id));
        if (!p) return;
        document.getElementById('editParticipantId').value = p.id;
        document.getElementById('editFirstName').value = p.firstName;
        document.getElementById('editLastName').value = p.lastName;
        document.getElementById('editNote').value = p.note || '';
        document.getElementById('editModal').classList.remove('hidden');
      }
    });

    const closeEditModal = () => document.getElementById('editModal').classList.add('hidden');
    document.getElementById('closeEditModalBtn').addEventListener('click', closeEditModal);
    document.getElementById('cancelEditBtn').addEventListener('click', closeEditModal);
    document.getElementById('editParticipantForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('editParticipantId').value;
      const p = state.participants.find(item => String(item.id) === String(id));
      if (!p) return;
      const firstName = document.getElementById('editFirstName').value.trim();
      const lastName = document.getElementById('editLastName').value.trim();
      const note = document.getElementById('editNote').value.trim();
      if (state.isRemote) {
        await remoteUpdateParticipant(id, { firstName, lastName, note });
      } else {
        p.firstName = firstName;
        p.lastName = lastName;
        p.note = note;
        saveState();
      }
      renderAll();
      closeEditModal();
      showToast('Katılımcı bilgileri güncellendi.', 'success');
    });

    const closeBulkModal = () => document.getElementById('bulkModal').classList.add('hidden');
    document.getElementById('openBulkAddBtn').addEventListener('click', () => {
      document.getElementById('bulkModal').classList.remove('hidden');
    });
    document.getElementById('closeBulkModalBtn').addEventListener('click', closeBulkModal);
    document.getElementById('cancelBulkBtn').addEventListener('click', closeBulkModal);
    document.getElementById('confirmBulkBtn').addEventListener('click', async () => {
      const lines = document.getElementById('bulkTextarea').value.split('\n').map(l => l.trim()).filter(Boolean);
      let addedCount = 0;
      for (const line of lines) {
        const parts = line.split(/\s+/);
        if (parts.length >= 2) {
          const ln = parts.pop();
          const fn = parts.join(' ');
          await addParticipant(fn, ln, '', 'Yönetici');
          addedCount++;
        } else if (parts.length === 1) {
          await addParticipant(parts[0], '-', '', 'Yönetici');
          addedCount++;
        }
      }
      document.getElementById('bulkTextarea').value = '';
      closeBulkModal();
      if (addedCount > 0) {
        showToast(`${addedCount} katılımcı toplu olarak eklendi.`, 'success');
      }
    });

    document.getElementById('settingEventTitle').addEventListener('input', (e) => {
      state.eventTitle = e.target.value || 'Büyük Çekiliş';
      saveState();
      renderAll();
    });
    document.getElementById('settingPrizeName').addEventListener('input', (e) => {
      state.prizeName = e.target.value || 'Sürpriz Ödül';
      saveState();
      renderAll();
    });
    document.getElementById('settingCustomQrUrl').addEventListener('input', (e) => {
      state.customQrUrl = e.target.value.trim();
      saveState();
      window.CekilisQR.renderQrCodes();
    });
    document.getElementById('settingAdminPin').addEventListener('input', (e) => {
      const val = e.target.value.trim();
      if (val) {
        state.adminPin = val;
        saveState();
      }
    });
    document.getElementById('settingAllowRepeat').addEventListener('change', (e) => {
      state.allowRepeatWinner = e.target.checked;
      saveState();
      renderAll();
    });
    document.getElementById('lockAdminBtn').addEventListener('click', () => {
      state.adminUnlocked = false;
      setActiveTab('lobby');
      showToast('Yönetim paneli kilitlendi.', 'info');
    });
    document.getElementById('cancelPinBtn').addEventListener('click', () => {
      document.getElementById('adminPinModal').classList.add('hidden');
    });
    document.getElementById('adminPinForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const entered = document.getElementById('adminPinInput').value;
      if (entered === state.adminPin) {
        state.adminUnlocked = true;
        document.getElementById('adminPinModal').classList.add('hidden');
        setActiveTab(pendingProtectedTab || 'admin');
        showToast('Yetkili erişimi açıldı.', 'success');
      } else {
        document.getElementById('adminPinError').classList.remove('hidden');
        document.getElementById('adminPinInput').select();
      }
    });

    document.getElementById('clearAllParticipantsBtn').addEventListener('click', () => {
      document.getElementById('confirmClearModal').classList.remove('hidden');
    });
    document.getElementById('cancelClearBtn').addEventListener('click', () => {
      document.getElementById('confirmClearModal').classList.add('hidden');
    });
    document.getElementById('confirmClearBtn').addEventListener('click', async () => {
      if (state.isRemote) {
        await remoteClearAll();
      } else {
        state.participants = [];
        state.winners = [];
        saveState();
      }
      renderAll();
      document.getElementById('confirmClearModal').classList.add('hidden');
      showToast('Tüm katılımcılar ve kazananlar temizlendi.', 'info');
    });

    document.getElementById('clearWinnersBtn').addEventListener('click', async () => {
      if (state.isRemote) {
        await remoteClearWinners();
      } else {
        state.winners = [];
        saveState();
      }
      renderAll();
      showToast('Kazanan geçmişi temizlendi.', 'info');
    });

    document.getElementById('exportCsvBtn').addEventListener('click', () => {
      const header = 'Bilet No,Ad,Soyad,Not,Giris Yontemi,Saat\n';
      const rows = state.participants.map(p =>
        `${p.ticket},"${p.firstName.replace(/"/g, '""')}","${p.lastName.replace(/"/g, '""')}","${(p.note || '').replace(/"/g, '""')}",${p.method},${p.time}`
      ).join('\n');
      const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cekilis_katilimcilari.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Katılımcı listesi CSV olarak indirildi.', 'success');
    });

    document.getElementById('startDrawBtn').addEventListener('click', () => window.CekilisDraw.runSuspenseDraw(false));
    document.getElementById('startBackupDrawBtn').addEventListener('click', () => window.CekilisDraw.runSuspenseDraw(true));

    const closeWinBtn = document.getElementById('closePersonalWinnerBtn');
    if (closeWinBtn) {
      closeWinBtn.addEventListener('click', () => {
        document.getElementById('personalWinnerOverlay').classList.add('hidden');
      });
    }

    document.getElementById('quickAdminBtn').addEventListener('click', () => {
      setActiveTab(state.activeTab === 'admin' ? 'lobby' : 'admin');
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        ['qrModal', 'bulkModal', 'editModal', 'confirmClearModal', 'adminPinModal', 'personalWinnerOverlay'].forEach(id => {
          document.getElementById(id).classList.add('hidden');
        });
        return;
      }
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;
      if ((e.key === 'y' || e.key === 'Y') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setActiveTab(state.activeTab === 'admin' ? 'lobby' : 'admin');
      }
    });
  }

  function init() {
    const banner = document.getElementById('jsWarningBanner');
    if (banner) banner.style.display = 'none';
    loadState();
    bindEvents();
    window.CekilisQR.renderQrCodes();
    setActiveTab(state.activeTab);
    renderAll();
  }

  window.CekilisApp = { renderAll, setActiveTab };
  init();
})(window);

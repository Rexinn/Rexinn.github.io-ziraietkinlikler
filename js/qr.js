(function (window) {
  function renderQrCodes() {
    const { state } = window.CekilisStore;
    const baseUrl = (state.customQrUrl && state.customQrUrl.trim())
      ? state.customQrUrl.trim().split('#')[0]
      : window.location.href.split('#')[0];

    const qrTarget = baseUrl.length > 180 ? 'https://cekilis.app/#checkin' : `${baseUrl}#checkin`;
    const lobbyBox = document.getElementById('lobbyQrBox');
    const modalBox = document.getElementById('modalQrBox');
    if (!lobbyBox || !modalBox) return;

    if (typeof window.qrcode === 'undefined') {
      const size = 21;
      let fallbackRects = '';
      const drawFinder = (ox, oy) => {
        fallbackRects += `<rect x="${ox}" y="${oy}" width="7" height="7" fill="#0f172a"/>`;
        fallbackRects += `<rect x="${ox + 1}" y="${oy + 1}" width="5" height="5" fill="#ffffff"/>`;
        fallbackRects += `<rect x="${ox + 2}" y="${oy + 2}" width="3" height="3" fill="#0f172a"/>`;
      };
      drawFinder(0, 0);
      drawFinder(14, 0);
      drawFinder(0, 14);
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const inFinder = (r < 8 && c < 8) || (r < 8 && c > 12) || (r > 12 && c < 8);
          if (!inFinder && ((r * 7 + c * 13 + r * c) % 3 === 0)) {
            fallbackRects += `<rect x="${c}" y="${r}" width="1" height="1" fill="#0f172a"/>`;
          }
        }
      }
      const fbSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#ffffff"/>${fallbackRects}</svg>`;
      lobbyBox.innerHTML = fbSvg;
      modalBox.innerHTML = fbSvg;
      return;
    }

    const qr = window.qrcode(0, 'M');
    qr.addData(qrTarget);
    qr.make();
    const count = qr.getModuleCount();
    let rects = '';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          rects += `<rect x="${c}" y="${r}" width="1" height="1" fill="#0f172a"/>`;
        }
      }
    }
    const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${count} ${count}" shape-rendering="crispEdges"><rect width="${count}" height="${count}" fill="#ffffff"/>${rects}</svg>`;
    lobbyBox.innerHTML = svgMarkup;
    modalBox.innerHTML = svgMarkup;
  }

  window.CekilisQR = { renderQrCodes };
})(window);

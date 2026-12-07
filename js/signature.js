(function (global) {
  'use strict';

  var ESDRG = (global.ESDRG = global.ESDRG || {});

  /**
   * Lightweight, touch-friendly high-DPI signature pad bound to a <canvas>.
   */
  function attachSignaturePad(canvas, initialDataUrl, onChange) {
    if (!canvas) return null;

    var ctx = canvas.getContext('2d');
    var drawing = false;
    var hasStroke = Boolean(initialDataUrl);
    var lastPoint = null;
    var currentDataUrl = initialDataUrl || '';

    function setupCanvas() {
      var rect = canvas.getBoundingClientRect();
      var width = Math.max(260, Math.round(rect.width || 320));
      var height = Math.max(110, Math.round(rect.height || 128));
      var dpr = Math.min(global.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.2;

      if (currentDataUrl) {
        drawDataUrl(currentDataUrl, width, height);
      }
    }

    function drawDataUrl(dataUrl, w, h) {
      var img = new Image();
      img.onload = function () {
        ctx.clearRect(0, 0, w, h);
        var scale = Math.min(w / img.width, h / img.height);
        var drawW = img.width * scale;
        var drawH = img.height * scale;
        var dx = (w - drawW) / 2;
        var dy = (h - drawH) / 2;
        ctx.drawImage(img, dx, dy, drawW, drawH);
      };
      img.src = dataUrl;
    }

    function getPoint(e) {
      var rect = canvas.getBoundingClientRect();
      var clientX = e.clientX;
      var clientY = e.clientY;
      if (e.touches && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      }
      return {
        x: clientX - rect.left,
        y: clientY - rect.top
      };
    }

    function startDraw(e) {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      if (canvas.setPointerCapture && e.pointerId !== undefined) {
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch (err) {
          // ignore
        }
      }
      drawing = true;
      lastPoint = getPoint(e);
      ctx.beginPath();
      ctx.arc(lastPoint.x, lastPoint.y, 1.1, 0, Math.PI * 2);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
      hasStroke = true;
      togglePlaceholder(false);
    }

    function moveDraw(e) {
      if (!drawing) return;
      e.preventDefault();
      var pt = getPoint(e);
      ctx.beginPath();
      ctx.moveTo(lastPoint.x, lastPoint.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      lastPoint = pt;
    }

    function endDraw(e) {
      if (!drawing) return;
      if (e) e.preventDefault();
      drawing = false;
      lastPoint = null;
      if (hasStroke) {
        currentDataUrl = canvas.toDataURL('image/png');
        if (typeof onChange === 'function') {
          onChange(currentDataUrl);
        }
      }
    }

    function togglePlaceholder(show) {
      var frame = canvas.parentElement;
      if (!frame) return;
      var ph = frame.querySelector('.sig-placeholder');
      if (ph) {
        ph.classList.toggle('hidden', !show);
      }
    }

    function clear() {
      var rect = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width || canvas.width, rect.height || canvas.height);
      hasStroke = false;
      currentDataUrl = '';
      togglePlaceholder(true);
      if (typeof onChange === 'function') {
        onChange('');
      }
    }

    if (global.PointerEvent) {
      canvas.addEventListener('pointerdown', startDraw);
      canvas.addEventListener('pointermove', moveDraw);
      canvas.addEventListener('pointerup', endDraw);
      canvas.addEventListener('pointercancel', endDraw);
    } else {
      canvas.addEventListener('mousedown', startDraw);
      canvas.addEventListener('mousemove', moveDraw);
      global.addEventListener('mouseup', endDraw);
      canvas.addEventListener('touchstart', startDraw, { passive: false });
      canvas.addEventListener('touchmove', moveDraw, { passive: false });
      canvas.addEventListener('touchend', endDraw, { passive: false });
    }

    setupCanvas();
    togglePlaceholder(!hasStroke);

    return {
      clear: clear,
      resize: setupCanvas
    };
  }

  ESDRG.signature = {
    attachSignaturePad: attachSignaturePad
  };
})(window);

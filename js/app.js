(function (global) {
  'use strict';

  var ESDRG = (global.ESDRG = global.ESDRG || {});

  var state = {
    profile: null,
    entries: [],
    activeEntryId: null,
    showAllDays: false,
    signaturePads: {},
    saveTimer: null
  };

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, type) {
    var container = document.getElementById('toastContainer');
    if (!container) return;
    var el = document.createElement('div');
    el.className = 'toast' + (type ? ' toast-' + type : '');
    el.textContent = message;
    container.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3200);
  }

  function updateSaveStatus(mode, customText) {
    var badge = document.getElementById('saveStatusBadge');
    var textEl = document.getElementById('saveStatusText');
    if (!badge || !textEl) return;

    badge.classList.remove('status-saved', 'status-saving', 'status-offline');
    if (!navigator.onLine) {
      badge.classList.add('status-offline');
      textEl.textContent = customText || 'Offline • Saved Locally';
      return;
    }
    if (mode === 'saving') {
      badge.classList.add('status-saving');
      textEl.textContent = customText || 'Saving...';
    } else if (mode === 'error') {
      badge.classList.add('status-offline');
      textEl.textContent = customText || 'Storage Full';
    } else {
      badge.classList.add('status-saved');
      textEl.textContent = customText || 'Saved Offline';
    }
  }

  function scheduleSave(immediate) {
    updateSaveStatus('saving');
    if (state.saveTimer) clearTimeout(state.saveTimer);
    var run = function () {
      var result = ESDRG.storage.saveEntries(state.entries);
      if (result.ok) {
        var now = result.timestamp;
        var hh = String(now.getHours()).padStart(2, '0');
        var mm = String(now.getMinutes()).padStart(2, '0');
        updateSaveStatus('saved', 'Saved ' + hh + ':' + mm);
      } else if (result.quotaExceeded) {
        updateSaveStatus('error', 'Storage Limit Reached');
        showToast('Device storage limit reached. Try removing extra photos before adding more.', 'error');
      } else {
        updateSaveStatus('error', 'Save Failed');
      }
    };

    if (immediate) {
      run();
    } else {
      state.saveTimer = setTimeout(run, 180);
    }
  }

  function findEntry(entryId) {
    for (var i = 0; i < state.entries.length; i++) {
      if (state.entries[i].id === entryId) return state.entries[i];
    }
    return null;
  }

  function formatManpowerBadge(entry) {
    var mp = ESDRG.format.getManpowerSummary(entry);
    return 'Staff: ' + mp.staffTotal + ' • Contractor: ' + mp.contractorWorkers + ' • Total: ' + mp.totalPersonnel;
  }

  function updateManpowerSummary(card, entry) {
    if (!card || !entry) return;
    var badge = card.querySelector('[data-manpower-summary="' + entry.id + '"]');
    if (badge) badge.textContent = formatManpowerBadge(entry);
  }

  /* ========================================================================
     Totals & Day Tabs Rendering
     ======================================================================== */

  function renderTotals() {
    var fmt = ESDRG.format;
    var totals = fmt.computeTotals(state.entries);

    document.getElementById('totalDaysBadge').textContent =
      totals.daysCount + (totals.daysCount === 1 ? ' Day' : ' Days');
    document.getElementById('statPoles').textContent = fmt.formatNumber(totals.polesInstalled);
    document.getElementById('statAbc').textContent = fmt.formatCombinedCableTotal(totals.abcSpans, totals.abcMeters);
    document.getElementById('statAac').textContent = fmt.formatCombinedCableTotal(totals.aacSpans, totals.aacMeters);
    document.getElementById('statStj').textContent = fmt.formatNumber(totals.stjCount);
    document.getElementById('statTj').textContent = fmt.formatNumber(totals.tjCount);
    document.getElementById('statTx').textContent = fmt.formatNumber(totals.transformers);
    document.getElementById('statRmu').textContent = fmt.formatNumber(totals.rmus);
    document.getElementById('statEarthingRod').textContent = fmt.formatNumber(totals.earthingRods);
  }

  function renderDayTabs() {
    var container = document.getElementById('dayTabsContainer');
    if (!container) return;

    var html = state.entries.map(function (entry, idx) {
      var isActive = entry.id === state.activeEntryId;
      var dateLabel = ESDRG.storage.formatDateDDMMYYYY(entry.date) || 'No Date';
      var subLabel = (entry.projectFeeder || '').trim() || 'Tap to edit';
      var photoBadge = entry.photos && entry.photos.length ? (' • ' + entry.photos.length + ' pic') : '';

      return (
        '<button type="button" role="tab" aria-selected="' + (isActive ? 'true' : 'false') + '" ' +
        'class="day-tab' + (isActive ? ' active' : '') + '" data-select-day="' + escapeHtml(entry.id) + '">' +
          '<span class="day-tab-top"><span>Day ' + (idx + 1) + '</span><span>' + escapeHtml(photoBadge) + '</span></span>' +
          '<span class="day-tab-date">' + escapeHtml(dateLabel) + '</span>' +
          '<span class="day-tab-sub">' + escapeHtml(subLabel) + '</span>' +
        '</button>'
      );
    }).join('');

    container.innerHTML = html;

    var modeLabel = document.getElementById('viewModeLabel');
    if (modeLabel) {
      modeLabel.textContent = state.showAllDays ? 'Single-Day View' : 'Show All Days';
    }
  }

  /* ========================================================================
     Entry Card HTML Builder
     ======================================================================== */

  function buildPhotoSectionHtml(entry) {
    var count = entry.photos ? entry.photos.length : 0;
    var maxPhotos = ESDRG.CONSTANTS.MAX_PHOTOS;
    var atLimit = count >= maxPhotos;

    var cardsHtml = '';
    if (count === 0) {
      cardsHtml = '<div class="photo-empty-hint">No site photos attached yet. Optional: add up to 4 compressed site photos for the PDF Photo Appendix.</div>';
    } else {
      cardsHtml = '<div class="photo-grid">' + entry.photos.map(function (p, i) {
        return (
          '<div class="photo-card" data-photo-id="' + escapeHtml(p.id) + '">' +
            '<div class="photo-thumb-wrap">' +
              '<img class="photo-thumb" src="' + p.dataUrl + '" alt="Site photo ' + (i + 1) + '" />' +
              '<button type="button" class="photo-remove-btn" data-remove-photo="' + escapeHtml(p.id) + '" aria-label="Remove photo">&times;</button>' +
            '</div>' +
            '<div class="photo-caption-wrap">' +
              '<input type="text" class="photo-caption-input" data-photo-caption="' + escapeHtml(p.id) + '" ' +
              'value="' + escapeHtml(p.caption || '') + '" placeholder="Caption (e.g., Pole Foundation)" maxlength="80" />' +
            '</div>' +
          '</div>'
        );
      }).join('') + '</div>';
    }

    return (
      '<div class="photo-upload-bar">' +
        '<input type="file" accept="image/*" capture="environment" class="sr-only" id="cam_' + escapeHtml(entry.id) + '" data-photo-input="camera" ' + (atLimit ? 'disabled' : '') + ' />' +
        '<input type="file" accept="image/*" multiple class="sr-only" id="gal_' + escapeHtml(entry.id) + '" data-photo-input="gallery" ' + (atLimit ? 'disabled' : '') + ' />' +
        '<label for="cam_' + escapeHtml(entry.id) + '" class="btn btn-secondary btn-sm' + (atLimit ? ' is-disabled' : '') + '" ' + (atLimit ? 'aria-disabled="true" style="opacity:0.5;pointer-events:none;"' : '') + '>' +
          '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>' +
          '<span>Take Photo</span>' +
        '</label>' +
        '<label for="gal_' + escapeHtml(entry.id) + '" class="btn btn-secondary btn-sm' + (atLimit ? ' is-disabled' : '') + '" ' + (atLimit ? 'aria-disabled="true" style="opacity:0.5;pointer-events:none;"' : '') + '>' +
          '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>' +
          '<span>Upload Photos</span>' +
        '</label>' +
        '<span class="photo-count-pill">' + count + ' / ' + maxPhotos + ' Photos</span>' +
      '</div>' +
      cardsHtml
    );
  }

  function buildEntryCardHtml(entry, idx) {
    var C = ESDRG.CONSTANTS;
    var dateDisplay = ESDRG.storage.formatDateDDMMYYYY(entry.date) || 'DD/MM/YYYY';
    var eid = escapeHtml(entry.id);

    var poleSizeOptions = C.POLE_SIZES.map(function (sz) {
      return '<option value="' + escapeHtml(sz) + '"' + (entry.poleSize === sz ? ' selected' : '') + '>' + escapeHtml(sz) + '</option>';
    }).join('');

    var txStatusPills = C.EQUIPMENT_STATUSES.map(function (st) {
      var active = entry.transformerStatus === st;
      return (
        '<button type="button" class="chip-btn chip-status' + (active ? ' active' : '') + '" ' +
        'data-status-field="transformerStatus" data-set-status="' + escapeHtml(st) + '">' + escapeHtml(st) + '</button>'
      );
    }).join('');

    var rmuStatusPills = C.EQUIPMENT_STATUSES.map(function (st) {
      var active = entry.rmuStatus === st;
      return (
        '<button type="button" class="chip-btn chip-status' + (active ? ' active' : '') + '" ' +
        'data-status-field="rmuStatus" data-set-status="' + escapeHtml(st) + '">' + escapeHtml(st) + '</button>'
      );
    }).join('');

    function buildJointVoltagePills(fieldName) {
      var selected = Array.isArray(entry[fieldName]) ? entry[fieldName] : [];
      return C.JOINT_VOLTAGES.map(function (volt) {
        var active = selected.indexOf(volt) !== -1;
        return (
          '<button type="button" class="chip-btn chip-status' + (active ? ' active' : '') + '" ' +
          'data-joint-voltage-field="' + fieldName + '" data-joint-voltage="' + escapeHtml(volt) + '">' + escapeHtml(volt) + '</button>'
        );
      }).join('');
    }

    var stjVoltagePills = buildJointVoltagePills('stjVoltages');
    var tjVoltagePills = buildJointVoltagePills('tjVoltages');

    var activityChips = C.ACTIVITY_PRESETS.map(function (act) {
      var active = entry.activities.indexOf(act.label) !== -1;
      return (
        '<button type="button" class="chip-btn' + (active ? ' active' : '') + '" ' +
        'data-toggle-activity="' + escapeHtml(act.label) + '">' + escapeHtml(act.label) + '</button>'
      );
    }).join('');

    var testChecks = C.TEST_OPTIONS.map(function (test) {
      var checked = entry.completedTests.indexOf(test) !== -1;
      return (
        '<label class="check-tile">' +
          '<input type="checkbox" data-toggle-array="completedTests" value="' + escapeHtml(test) + '"' + (checked ? ' checked' : '') + ' />' +
          '<span>' + escapeHtml(test) + '</span>' +
        '</label>'
      );
    }).join('');

    var weatherPills = C.WEATHER_PILLS.map(function (wp) {
      var active = entry.weatherStatus.indexOf(wp.label) !== -1;
      var cls = wp.type === 'clear' ? 'chip-weather-clear' : 'chip-weather-delay';
      return (
        '<button type="button" class="chip-btn ' + cls + (active ? ' active' : '') + '" ' +
        'data-toggle-weather="' + escapeHtml(wp.label) + '">' + escapeHtml(wp.label) + '</button>'
      );
    }).join('');

    return (
      '<article class="entry-card" data-entry-id="' + eid + '">' +
        '<div class="entry-card-header">' +
          '<div class="entry-card-title-group">' +
            '<span class="entry-day-badge">DAY ' + (idx + 1) + '</span>' +
            '<div>' +
              '<h2 class="entry-card-heading">Basic Info</h2>' +
              '<span class="entry-card-meta" data-header-meta="' + eid + '">' + escapeHtml(dateDisplay) + (entry.projectFeeder ? ' • ' + escapeHtml(entry.projectFeeder) : '') + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="entry-card-actions">' +
            '<button type="button" class="btn btn-secondary btn-xs" data-duplicate-entry="' + eid + '">Duplicate</button>' +
            '<button type="button" class="btn btn-danger-outline btn-xs" data-delete-entry="' + eid + '">Delete</button>' +
          '</div>' +
        '</div>' +

        '<div class="entry-card-body">' +
          /* SECTION 1: BASIC INFO */
          '<section class="form-section">' +
            '<div class="section-header">' +
              '<h3 class="section-title"><span class="section-num">1</span> Basic Info</h3>' +
              '<span class="section-hint">Section 1 of Site Daily Report</span>' +
            '</div>' +
            '<div class="form-grid form-grid-2">' +
              '<div class="form-field">' +
                '<label for="date_' + eid + '">' +
                  '<span>Date</span>' +
                  '<span class="date-display-pill" data-date-pill="' + eid + '">' + escapeHtml(dateDisplay) + '</span>' +
                '</label>' +
                '<input type="date" id="date_' + eid + '" data-field="date" value="' + escapeHtml(entry.date) + '" />' +
              '</div>' +
              '<div class="form-field">' +
                '<label for="unit_' + eid + '">Unit / Department (Report Header)</label>' +
                '<input type="text" id="unit_' + eid + '" list="unitDeptOptions" data-field="unitDepartment" value="' + escapeHtml(entry.unitDepartment || '') + '" placeholder="e.g., Project Delivery" />' +
              '</div>' +
            '</div>' +
            '<div class="form-field" style="margin-top:12px;">' +
              '<label for="feeder_' + eid + '">Project / Feeder / Substation Name</label>' +
              '<input type="text" id="feeder_' + eid + '" data-field="projectFeeder" value="' + escapeHtml(entry.projectFeeder) + '" placeholder="e.g., 11kV Feeder / PE Name" />' +
            '</div>' +
            '<div class="form-field" style="margin-top:12px;">' +
              '<span class="field-label">Shutdown / PTW Reference</span>' +
              '<div class="ptw-row">' +
                '<div class="segmented-control" role="group" aria-label="Outage mode">' +
                  '<button type="button" class="seg-btn' + (entry.ptwMode === 'shutdown' ? ' active active-amber' : '') + '" data-ptw-mode="shutdown">Shutdown / PTW</button>' +
                  '<button type="button" class="seg-btn' + (entry.ptwMode === 'non-shutdown' ? ' active active-emerald' : '') + '" data-ptw-mode="non-shutdown">Non-Shutdown</button>' +
                '</div>' +
                '<input type="text" data-field="ptwRef" value="' + escapeHtml(entry.ptwRef) + '" placeholder="' + (entry.ptwMode === 'shutdown' ? 'Enter PTW / Outage Reference No.' : 'Optional reference / work permit note') + '" />' +
              '</div>' +
            '</div>' +
          '</section>' +

          /* SECTION 2: SITE STAFF & LABOUR RECORD */
          '<section class="form-section">' +
            '<div class="section-header">' +
              '<h3 class="section-title"><span class="section-num">2</span> Site Staff &amp; Labour Record</h3>' +
              '<span class="manpower-summary-pill" data-manpower-summary="' + eid + '">' + escapeHtml(formatManpowerBadge(entry)) + '</span>' +
            '</div>' +
            '<div class="manpower-groups">' +
              /* Subsection A: Site Staff */
              '<div class="manpower-group">' +
                '<div class="manpower-group-header">' +
                  '<span class="manpower-group-title">Site Staff</span>' +
                  '<span class="section-hint">Headcount on site</span>' +
                '</div>' +
                '<div class="manpower-grid-3">' +
                  '<div class="qty-card">' +
                    '<div class="qty-card-top">' +
                      '<span class="qty-name">Engineer</span>' +
                      '<span class="qty-unit-tag">nos.</span>' +
                    '</div>' +
                    '<div class="stepper-row">' +
                      '<button type="button" class="stepper-btn" data-step-field="staffEngineer" data-step-delta="-1" aria-label="Decrease Engineer count">&minus;</button>' +
                      '<input type="number" min="0" step="1" inputmode="numeric" class="stepper-input" data-num-field="staffEngineer" value="' + entry.staffEngineer + '" aria-label="Engineer count" />' +
                      '<button type="button" class="stepper-btn stepper-btn-plus" data-step-field="staffEngineer" data-step-delta="1" aria-label="Increase Engineer count">+</button>' +
                    '</div>' +
                  '</div>' +

                  '<div class="qty-card">' +
                    '<div class="qty-card-top">' +
                      '<span class="qty-name">Technician</span>' +
                      '<span class="qty-unit-tag">nos.</span>' +
                    '</div>' +
                    '<div class="stepper-row">' +
                      '<button type="button" class="stepper-btn" data-step-field="staffTechnician" data-step-delta="-1" aria-label="Decrease Technician count">&minus;</button>' +
                      '<input type="number" min="0" step="1" inputmode="numeric" class="stepper-input" data-num-field="staffTechnician" value="' + entry.staffTechnician + '" aria-label="Technician count" />' +
                      '<button type="button" class="stepper-btn stepper-btn-plus" data-step-field="staffTechnician" data-step-delta="1" aria-label="Increase Technician count">+</button>' +
                    '</div>' +
                  '</div>' +

                  '<div class="qty-card">' +
                    '<div class="qty-card-top">' +
                      '<span class="qty-name">Assistant Tech</span>' +
                      '<span class="qty-unit-tag">nos.</span>' +
                    '</div>' +
                    '<div class="stepper-row">' +
                      '<button type="button" class="stepper-btn" data-step-field="staffAssistantTech" data-step-delta="-1" aria-label="Decrease Assistant Tech count">&minus;</button>' +
                      '<input type="number" min="0" step="1" inputmode="numeric" class="stepper-input" data-num-field="staffAssistantTech" value="' + entry.staffAssistantTech + '" aria-label="Assistant Tech count" />' +
                      '<button type="button" class="stepper-btn stepper-btn-plus" data-step-field="staffAssistantTech" data-step-delta="1" aria-label="Increase Assistant Tech count">+</button>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +

              /* Subsection B: Contractor Workers */
              '<div class="manpower-group">' +
                '<div class="manpower-group-header">' +
                  '<span class="manpower-group-title">Contractor Workers</span>' +
                  '<span class="section-hint">External / contractor labour</span>' +
                '</div>' +
                '<div class="qty-card">' +
                  '<div class="qty-card-top">' +
                    '<span class="qty-name">Contractor Workers</span>' +
                    '<span class="qty-unit-tag">nos.</span>' +
                  '</div>' +
                  '<div class="stepper-row">' +
                    '<button type="button" class="stepper-btn" data-step-field="contractorWorkers" data-step-delta="-1" aria-label="Decrease Contractor Workers count">&minus;</button>' +
                    '<input type="number" min="0" step="1" inputmode="numeric" class="stepper-input" data-num-field="contractorWorkers" value="' + entry.contractorWorkers + '" aria-label="Contractor Workers count" />' +
                    '<button type="button" class="stepper-btn stepper-btn-plus" data-step-field="contractorWorkers" data-step-delta="1" aria-label="Increase Contractor Workers count">+</button>' +
                  '</div>' +
                  '<div class="qty-subfields">' +
                    '<div class="qty-subfield">' +
                      '<label for="contractorName_' + eid + '">Contractor Name (Optional)</label>' +
                      '<input type="text" id="contractorName_' + eid + '" data-field="contractorName" value="' + escapeHtml(entry.contractorName || '') + '" placeholder="e.g., Contractor Company Name" />' +
                    '</div>' +
                    '<div class="qty-subfield">' +
                      '<label for="contractorRemarks_' + eid + '">Role / Trade Remarks (Optional)</label>' +
                      '<input type="text" id="contractorRemarks_' + eid + '" data-field="contractorRemarks" value="' + escapeHtml(entry.contractorRemarks || '') + '" placeholder="e.g., 1 Supervisor, 3 Wiremen, 2 General Workers" />' +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</section>' +

          /* SECTION 3: WORKS DONE */
          '<section class="form-section">' +
            '<div class="section-header">' +
              '<h3 class="section-title"><span class="section-num">3</span> Works Done</h3>' +
              '<span class="section-hint">Structured table in report</span>' +
            '</div>' +
            '<div class="qty-grid">' +
              /* Poles Installed */
              '<div class="qty-card">' +
                '<div class="qty-card-top">' +
                  '<span class="qty-name">Poles Installed</span>' +
                  '<span class="qty-unit-tag">nos.</span>' +
                '</div>' +
                '<div class="stepper-row">' +
                  '<button type="button" class="stepper-btn" data-step-field="polesInstalled" data-step-delta="-1" aria-label="Decrease Poles Installed">&minus;</button>' +
                  '<input type="number" min="0" step="1" inputmode="numeric" class="stepper-input" data-num-field="polesInstalled" value="' + entry.polesInstalled + '" aria-label="Poles Installed count" />' +
                  '<button type="button" class="stepper-btn stepper-btn-plus" data-step-field="polesInstalled" data-step-delta="1" aria-label="Increase Poles Installed">+</button>' +
                '</div>' +
                '<div class="qty-extra">' +
                  '<label class="qty-extra-label" for="poleSize_' + eid + '">Pole Size:</label>' +
                  '<select id="poleSize_' + eid + '" class="qty-select" data-field="poleSize">' + poleSizeOptions + '</select>' +
                '</div>' +
              '</div>' +

              /* Earthing Rod */
              '<div class="qty-card">' +
                '<div class="qty-card-top">' +
                  '<span class="qty-name">Earthing Rod</span>' +
                  '<span class="qty-unit-tag">nos.</span>' +
                '</div>' +
                '<div class="stepper-row">' +
                  '<button type="button" class="stepper-btn" data-step-field="earthingRodCount" data-step-delta="-1" aria-label="Decrease Earthing Rod count">&minus;</button>' +
                  '<input type="number" min="0" step="1" inputmode="numeric" class="stepper-input" data-num-field="earthingRodCount" value="' + entry.earthingRodCount + '" aria-label="Earthing Rod quantity" />' +
                  '<button type="button" class="stepper-btn stepper-btn-plus" data-step-field="earthingRodCount" data-step-delta="1" aria-label="Increase Earthing Rod count">+</button>' +
                '</div>' +
                '<div class="qty-subfield">' +
                  '<label for="earthingSpec_' + eid + '">Rod Type / Size (Optional)</label>' +
                  '<input type="text" id="earthingSpec_' + eid + '" list="earthingSpecOptions" data-field="earthingRodSpec" value="' + escapeHtml(entry.earthingRodSpec || '') + '" placeholder="e.g., Copper Bonded 16mm x 1.8m" />' +
                '</div>' +
              '</div>' +

              /* ABC Cable Strung */
              '<div class="qty-card">' +
                '<div class="qty-card-top">' +
                  '<span class="qty-name">ABC Cable Strung</span>' +
                  '<div class="segmented-control" role="group" aria-label="ABC unit">' +
                    '<button type="button" class="seg-btn' + (entry.abcUnit === 'spans' ? ' active' : '') + '" data-unit-field="abcUnit" data-unit-val="spans">spans</button>' +
                    '<button type="button" class="seg-btn' + (entry.abcUnit === 'meters' ? ' active' : '') + '" data-unit-field="abcUnit" data-unit-val="meters">meters</button>' +
                  '</div>' +
                '</div>' +
                '<div class="stepper-row">' +
                  '<button type="button" class="stepper-btn" data-step-field="abcStrung" data-step-delta="-1" aria-label="Decrease ABC Strung">&minus;</button>' +
                  '<input type="number" min="0" step="any" inputmode="decimal" class="stepper-input" data-num-field="abcStrung" value="' + entry.abcStrung + '" aria-label="ABC Cable Strung value" />' +
                  '<button type="button" class="stepper-btn stepper-btn-plus" data-step-field="abcStrung" data-step-delta="1" aria-label="Increase ABC Strung">+</button>' +
                '</div>' +
                (entry.abcUnit === 'meters'
                  ? '<div class="qty-extra"><button type="button" class="quick-add-btn" data-step-field="abcStrung" data-step-delta="10">+10m</button><button type="button" class="quick-add-btn" data-step-field="abcStrung" data-step-delta="50">+50m</button><button type="button" class="quick-add-btn" data-step-field="abcStrung" data-step-delta="100">+100m</button></div>'
                  : '<div class="qty-extra"><span class="qty-extra-label">Unit: overhead spans</span></div>') +
              '</div>' +

              /* AAC Cable Dismantled */
              '<div class="qty-card">' +
                '<div class="qty-card-top">' +
                  '<span class="qty-name">AAC Cable Dismantled</span>' +
                  '<div class="segmented-control" role="group" aria-label="AAC unit">' +
                    '<button type="button" class="seg-btn' + (entry.aacUnit === 'spans' ? ' active' : '') + '" data-unit-field="aacUnit" data-unit-val="spans">spans</button>' +
                    '<button type="button" class="seg-btn' + (entry.aacUnit === 'meters' ? ' active' : '') + '" data-unit-field="aacUnit" data-unit-val="meters">meters</button>' +
                  '</div>' +
                '</div>' +
                '<div class="stepper-row">' +
                  '<button type="button" class="stepper-btn" data-step-field="aacDismantled" data-step-delta="-1" aria-label="Decrease AAC Dismantled">&minus;</button>' +
                  '<input type="number" min="0" step="any" inputmode="decimal" class="stepper-input" data-num-field="aacDismantled" value="' + entry.aacDismantled + '" aria-label="AAC Cable Dismantled value" />' +
                  '<button type="button" class="stepper-btn stepper-btn-plus" data-step-field="aacDismantled" data-step-delta="1" aria-label="Increase AAC Dismantled">+</button>' +
                '</div>' +
                (entry.aacUnit === 'meters'
                  ? '<div class="qty-extra"><button type="button" class="quick-add-btn" data-step-field="aacDismantled" data-step-delta="10">+10m</button><button type="button" class="quick-add-btn" data-step-field="aacDismantled" data-step-delta="50">+50m</button><button type="button" class="quick-add-btn" data-step-field="aacDismantled" data-step-delta="100">+100m</button></div>'
                  : '<div class="qty-extra"><span class="qty-extra-label">Unit: overhead spans</span></div>') +
              '</div>' +

              /* Cable Jointing — STJ (Straight-Through Joint) */
              '<div class="qty-card">' +
                '<div class="qty-card-top">' +
                  '<span class="qty-name">Cable Jointing (STJ)</span>' +
                  '<span class="qty-unit-tag">nos.</span>' +
                '</div>' +
                '<div class="stepper-row">' +
                  '<button type="button" class="stepper-btn" data-step-field="stjCount" data-step-delta="-1" aria-label="Decrease STJ count">&minus;</button>' +
                  '<input type="number" min="0" step="1" inputmode="numeric" class="stepper-input" data-num-field="stjCount" value="' + entry.stjCount + '" aria-label="Cable Jointing STJ count" />' +
                  '<button type="button" class="stepper-btn stepper-btn-plus" data-step-field="stjCount" data-step-delta="1" aria-label="Increase STJ count">+</button>' +
                '</div>' +
                '<div class="chip-group" role="group" aria-label="STJ voltage level">' + stjVoltagePills + '</div>' +
                '<div class="qty-subfield">' +
                  '<label for="stjComment_' + eid + '">STJ Details / Comment (Optional)</label>' +
                  '<input type="text" id="stjComment_' + eid + '" list="jointCommentOptions" data-field="stjComment" value="' + escapeHtml(entry.stjComment || '') + '" placeholder="e.g., 11kV 3C 240mm², 33kV, LV, remarks" />' +
                '</div>' +
                '<div class="qty-extra"><span class="qty-extra-label">Straight-Through Joint (STJ)</span></div>' +
              '</div>' +

              /* Cable Jointing — TJ (Termination Joint) */
              '<div class="qty-card">' +
                '<div class="qty-card-top">' +
                  '<span class="qty-name">Cable Jointing (TJ)</span>' +
                  '<span class="qty-unit-tag">nos.</span>' +
                '</div>' +
                '<div class="stepper-row">' +
                  '<button type="button" class="stepper-btn" data-step-field="tjCount" data-step-delta="-1" aria-label="Decrease TJ count">&minus;</button>' +
                  '<input type="number" min="0" step="1" inputmode="numeric" class="stepper-input" data-num-field="tjCount" value="' + entry.tjCount + '" aria-label="Cable Jointing TJ count" />' +
                  '<button type="button" class="stepper-btn stepper-btn-plus" data-step-field="tjCount" data-step-delta="1" aria-label="Increase TJ count">+</button>' +
                '</div>' +
                '<div class="chip-group" role="group" aria-label="TJ voltage level">' + tjVoltagePills + '</div>' +
                '<div class="qty-subfield">' +
                  '<label for="tjComment_' + eid + '">TJ Details / Comment (Optional)</label>' +
                  '<input type="text" id="tjComment_' + eid + '" list="jointCommentOptions" data-field="tjComment" value="' + escapeHtml(entry.tjComment || '') + '" placeholder="e.g., 11kV, 33kV, LV, indoor/outdoor, remarks" />' +
                '</div>' +
                '<div class="qty-extra"><span class="qty-extra-label">Termination Joint (TJ)</span></div>' +
              '</div>' +

              /* Transformer Section */
              '<div class="qty-card">' +
                '<div class="qty-card-top">' +
                  '<span class="qty-name">Transformer</span>' +
                  '<span class="qty-unit-tag">units</span>' +
                '</div>' +
                '<div class="stepper-row">' +
                  '<button type="button" class="stepper-btn" data-step-field="transformerCount" data-step-delta="-1" aria-label="Decrease Transformer count">&minus;</button>' +
                  '<input type="number" min="0" step="1" inputmode="numeric" class="stepper-input" data-num-field="transformerCount" value="' + entry.transformerCount + '" aria-label="Transformer count" />' +
                  '<button type="button" class="stepper-btn stepper-btn-plus" data-step-field="transformerCount" data-step-delta="1" aria-label="Increase Transformer count">+</button>' +
                '</div>' +
                '<div class="qty-subfields">' +
                  '<div class="qty-subfield">' +
                    '<label for="txType_' + eid + '">Transformer Type</label>' +
                    '<input type="text" id="txType_' + eid + '" list="txTypeOptions" data-field="transformerType" value="' + escapeHtml(entry.transformerType) + '" placeholder="e.g., Pole-Mounted, GMT" />' +
                  '</div>' +
                  '<div class="qty-subfield">' +
                    '<label for="txSize_' + eid + '">Transformer Size (kVA)</label>' +
                    '<input type="text" id="txSize_' + eid + '" list="txSizeOptions" data-field="transformerSize" value="' + escapeHtml(entry.transformerSize) + '" placeholder="e.g., 300 kVA, 500 kVA" />' +
                  '</div>' +
                '</div>' +
                '<div class="chip-group" role="group" aria-label="Transformer status">' + txStatusPills + '</div>' +
              '</div>' +

              /* RMU Section */
              '<div class="qty-card">' +
                '<div class="qty-card-top">' +
                  '<span class="qty-name">RMU (Ring Main Unit)</span>' +
                  '<span class="qty-unit-tag">units</span>' +
                '</div>' +
                '<div class="stepper-row">' +
                  '<button type="button" class="stepper-btn" data-step-field="rmuCount" data-step-delta="-1" aria-label="Decrease RMU count">&minus;</button>' +
                  '<input type="number" min="0" step="1" inputmode="numeric" class="stepper-input" data-num-field="rmuCount" value="' + entry.rmuCount + '" aria-label="RMU count" />' +
                  '<button type="button" class="stepper-btn stepper-btn-plus" data-step-field="rmuCount" data-step-delta="1" aria-label="Increase RMU count">+</button>' +
                '</div>' +
                '<div class="qty-subfields">' +
                  '<div class="qty-subfield">' +
                    '<label for="rmuType_' + eid + '">RMU Type</label>' +
                    '<input type="text" id="rmuType_' + eid + '" list="rmuTypeOptions" data-field="rmuType" value="' + escapeHtml(entry.rmuType) + '" placeholder="e.g., SF6 Insulated, Vacuum" />' +
                  '</div>' +
                  '<div class="qty-subfield">' +
                    '<label for="rmuSize_' + eid + '">RMU Size / Config</label>' +
                    '<input type="text" id="rmuSize_' + eid + '" list="rmuSizeOptions" data-field="rmuSize" value="' + escapeHtml(entry.rmuSize) + '" placeholder="e.g., 11kV 2+1 Way, 3-Way" />' +
                  '</div>' +
                '</div>' +
                '<div class="chip-group" role="group" aria-label="RMU status">' + rmuStatusPills + '</div>' +
              '</div>' +
            '</div>' +
          '</section>' +

          /* SECTION 4: DESCRIPTION & TESTING DETAILS */
          '<section class="form-section">' +
            '<div class="section-header">' +
              '<h3 class="section-title"><span class="section-num">4</span> Description &amp; Testing Details</h3>' +
              '<span class="section-hint">Quick-tap presets</span>' +
            '</div>' +
            '<div class="form-grid">' +
              '<div class="form-field">' +
                '<label for="obj_' + eid + '">Objective / Goal / Purpose</label>' +
                '<div class="chip-group" style="margin-bottom:4px;" aria-label="Main Activity Presets">' + activityChips + '</div>' +
                '<textarea id="obj_' + eid + '" data-field="objective" placeholder="Tap preset chips above or describe today\'s site objective...">' + escapeHtml(entry.objective) + '</textarea>' +
              '</div>' +

              '<div class="form-field">' +
                '<label for="find_' + eid + '">Site Findings / Work Details / Test Results</label>' +
                '<textarea id="find_' + eid + '" data-field="findings" placeholder="Enter work locations, pole numbers, span details, test readings (e.g., IR > 1000 MOhm, Earth = 1.8 Ohm), and site conclusions...">' + escapeHtml(entry.findings) + '</textarea>' +
              '</div>' +

              '<div class="form-field">' +
                '<span class="field-label">Completed Electrical Tests</span>' +
                '<div class="checkbox-grid">' + testChecks + '</div>' +
                '<textarea id="testRemarks_' + eid + '" data-field="testRemarks" rows="2" style="min-height:70px;margin-top:6px;" placeholder="Write other electrical tests or test readings (e.g., Pressure / Hi-Pot Test, IR > 1000 MOhm, Earth = 1.8 Ohm, Voltage Check)...">' + escapeHtml(entry.testRemarks || '') + '</textarea>' +
              '</div>' +

              '<div class="form-field">' +
                '<span class="field-label">Weather &amp; Delays (Others)</span>' +
                '<div class="chip-group" style="margin-bottom:6px;">' + weatherPills + '</div>' +
                '<textarea data-field="othersRemarks" rows="2" style="min-height:70px;" placeholder="Optional remarks on weather impact, material delivery, ROW/access, or follow-up actions...">' + escapeHtml(entry.othersRemarks) + '</textarea>' +
              '</div>' +
            '</div>' +
          '</section>' +

          /* SECTION 5: SITE PHOTO ATTACHMENTS */
          '<section class="form-section">' +
            '<div class="section-header">' +
              '<h3 class="section-title"><span class="section-num">5</span> Site Photo Attachments</h3>' +
              '<span class="section-hint">Auto-compressed for PDF Appendix</span>' +
            '</div>' +
            '<div data-photo-area="' + eid + '">' +
              buildPhotoSectionHtml(entry) +
            '</div>' +
          '</section>' +

          /* SECTION 6: SIGNATURE */
          '<section class="form-section">' +
            '<div class="section-header">' +
              '<h3 class="section-title"><span class="section-num">6</span> Signature</h3>' +
              '<button type="button" class="btn btn-secondary btn-xs" data-save-as-profile="' + eid + '">Save Names as Default</button>' +
            '</div>' +
            '<div class="signoff-grid">' +
              /* Prepared By */
              '<div class="signoff-box">' +
                '<div class="signoff-box-header">' +
                  '<h4 class="signoff-box-title">Prepared by (Technician)</h4>' +
                '</div>' +
                '<div class="form-field">' +
                  '<label for="prepName_' + eid + '">Name</label>' +
                  '<input type="text" id="prepName_' + eid + '" data-field="preparedByName" value="' + escapeHtml(entry.preparedByName) + '" placeholder="Enter technician name" />' +
                '</div>' +
                '<div class="form-field">' +
                  '<label for="prepDesig_' + eid + '">Designation</label>' +
                  '<input type="text" id="prepDesig_' + eid + '" data-field="preparedByDesignation" value="' + escapeHtml(entry.preparedByDesignation) + '" placeholder="e.g., Site Technician / Supervisor" />' +
                '</div>' +
                '<div class="form-field">' +
                  '<label for="prepDate_' + eid + '">Date (DD/MM/YYYY)</label>' +
                  '<div class="date-input-inline">' +
                    '<input type="text" id="prepDate_' + eid + '" data-field="preparedByDate" value="' + escapeHtml(entry.preparedByDate) + '" placeholder="DD/MM/YYYY" />' +
                    '<button type="button" class="btn btn-secondary btn-xs" data-fill-prep-date="' + eid + '" title="Fill with entry date">Entry Date</button>' +
                  '</div>' +
                '</div>' +
                '<div class="sig-pad-wrapper">' +
                  '<div class="sig-pad-header">' +
                    '<span>Digital Signature (Optional)</span>' +
                    '<button type="button" class="text-action-btn text-action-danger" data-clear-sig="' + eid + '">Clear</button>' +
                  '</div>' +
                  '<div class="sig-canvas-frame">' +
                    '<canvas class="sig-canvas" data-sig-canvas="' + eid + '"></canvas>' +
                    '<div class="sig-placeholder' + (entry.signatureDataUrl ? ' hidden' : '') + '">Sign here with finger or mouse</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +

              /* Verified By */
              '<div class="signoff-box">' +
                '<div class="signoff-box-header">' +
                  '<h4 class="signoff-box-title">Verified by (Project Engineer)</h4>' +
                '</div>' +
                '<div class="form-field">' +
                  '<label for="verName_' + eid + '">Name</label>' +
                  '<input type="text" id="verName_' + eid + '" data-field="verifiedByName" value="' + escapeHtml(entry.verifiedByName) + '" placeholder="Enter engineer name" />' +
                '</div>' +
                '<div class="form-field">' +
                  '<label for="verDesig_' + eid + '">Designation</label>' +
                  '<input type="text" id="verDesig_' + eid + '" data-field="verifiedByDesignation" value="' + escapeHtml(entry.verifiedByDesignation) + '" placeholder="e.g., Project Engineer" />' +
                '</div>' +
                '<div class="form-field">' +
                  '<label for="verDate_' + eid + '">Date (DD/MM/YYYY)</label>' +
                  '<input type="text" id="verDate_' + eid + '" data-field="verifiedByDate" value="' + escapeHtml(entry.verifiedByDate) + '" placeholder="Leave blank for manual sign-off" />' +
                '</div>' +
                '<div class="sig-pad-wrapper">' +
                  '<div class="sig-pad-header"><span>Engineer Signature Space</span></div>' +
                  '<div class="manual-sign-box">Blank signature space reserved in PDF &amp; Excel for Project Engineer manual sign-off</div>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</section>' +
        '</div>' +
      '</article>'
    );
  }

  function renderEntries() {
    var container = document.getElementById('entriesContainer');
    if (!container) return;

    state.signaturePads = {};

    var entriesToShow = state.showAllDays
      ? state.entries.map(function (e, i) { return { entry: e, idx: i }; })
      : state.entries
          .map(function (e, i) { return { entry: e, idx: i }; })
          .filter(function (item) { return item.entry.id === state.activeEntryId; });

    if (entriesToShow.length === 0 && state.entries.length > 0) {
      state.activeEntryId = state.entries[0].id;
      entriesToShow = [{ entry: state.entries[0], idx: 0 }];
    }

    container.innerHTML = entriesToShow.map(function (item) {
      return buildEntryCardHtml(item.entry, item.idx);
    }).join('');

    // Initialize signature pads after DOM mount
    entriesToShow.forEach(function (item) {
      var entry = item.entry;
      var canvas = container.querySelector('[data-sig-canvas="' + entry.id + '"]');
      if (canvas) {
        state.signaturePads[entry.id] = ESDRG.signature.attachSignaturePad(
          canvas,
          entry.signatureDataUrl,
          function (dataUrl) {
            entry.signatureDataUrl = dataUrl;
            scheduleSave(false);
          }
        );
      }
    });
  }

  function renderAll() {
    renderTotals();
    renderDayTabs();
    renderEntries();
  }

  /* ========================================================================
     Live Corporate Preview Renderer
     ======================================================================== */

  function renderPreviewModal() {
    var container = document.getElementById('previewSheetsContainer');
    if (!container) return;

    var fmt = ESDRG.format;
    var logoSrc = (ESDRG.COMPANY_LOGO && ESDRG.COMPANY_LOGO.dataUrl) || 'assets/company-logo.png';

    container.innerHTML = state.entries.map(function (entry, idx) {
      var dateStr = ESDRG.storage.formatDateDDMMYYYY(entry.date) || '-';
      var outageMode = fmt.formatOutageMode(entry);
      var ptwRef = fmt.formatPtwReferenceOnly(entry);
      var activitiesText = (entry.activities && entry.activities.length > 0)
        ? entry.activities.join(', ')
        : '-';
      var manpowerRows = fmt.getManpowerRows(entry);
      var manpowerRowsHtml = manpowerRows.map(function (mr) {
        return (
          '<tr' + (mr.isTotal ? ' class="sdr-total-row"' : '') + '>' +
            '<td><strong>' + escapeHtml(mr.item) + '</strong></td>' +
            '<td class="num-col sdr-qty-val">' + escapeHtml(mr.qtyText) + '</td>' +
            '<td class="num-col">' + escapeHtml(mr.unit) + '</td>' +
            '<td>' + escapeHtml(mr.spec) + '</td>' +
          '</tr>'
        );
      }).join('');

      var qtyRows = fmt.getQuantityRows(entry);

      var qtyRowsHtml = qtyRows.map(function (qr) {
        return (
          '<tr>' +
            '<td><strong>' + escapeHtml(qr.item) + '</strong></td>' +
            '<td class="num-col sdr-qty-val">' + escapeHtml(qr.qtyText) + '</td>' +
            '<td class="num-col">' + escapeHtml(qr.unit) + '</td>' +
            '<td>' + escapeHtml(qr.spec) + '</td>' +
          '</tr>'
        );
      }).join('');

      var hasTestChecks = entry.completedTests && entry.completedTests.length > 0;
      var testRemarksText = (entry.testRemarks || '').trim();
      var testsHtml = (hasTestChecks || testRemarksText)
        ? (hasTestChecks
            ? '<div class="sdr-chip-row">' + entry.completedTests.map(function (t) {
                return '<span class="sdr-chip">&#10003; ' + escapeHtml(t) + '</span>';
              }).join('') + '</div>'
            : '') +
          (testRemarksText
            ? '<div class="sdr-pre" style="' + (hasTestChecks ? 'margin-top:6px;' : '') + '">' + escapeHtml(testRemarksText) + '</div>'
            : '')
        : '<div class="sdr-pre sdr-muted">None recorded</div>';

      var weatherHtml = (entry.weatherStatus && entry.weatherStatus.length > 0)
        ? '<div class="sdr-chip-row">' + entry.weatherStatus.map(function (w) {
            var isClear = w === 'Clear Weather';
            return '<span class="sdr-chip' + (isClear ? '' : ' sdr-chip-delay') + '">' + escapeHtml(w) + '</span>';
          }).join('') + '</div>'
        : '<div class="sdr-chip-row"><span class="sdr-chip sdr-chip-neutral">Normal / Not Specified</span></div>';

      var photosHtml = '';
      if (entry.photos && entry.photos.length > 0) {
        photosHtml =
          '<div class="sdr-section">' +
            '<div class="sdr-section-bar">7. Site Photo Appendix</div>' +
            '<div class="sdr-photo-grid">' +
              entry.photos.map(function (p, pi) {
                return (
                  '<div class="sdr-photo-cell">' +
                    '<img src="' + p.dataUrl + '" alt="' + escapeHtml(p.caption || ('Site Photo ' + (pi + 1))) + '" />' +
                    '<div class="sdr-photo-caption">' + escapeHtml((p.caption || '').trim() || ('Site Photo ' + (pi + 1))) + '</div>' +
                  '</div>'
                );
              }).join('') +
            '</div>' +
          '</div>';
      }

      return (
        '<div class="preview-sheet">' +
          '<div class="preview-day-tag">' +
            '<span>Page ' + (idx + 1) + ' of ' + state.entries.length + ' &bull; Day ' + (idx + 1) + '</span>' +
            '<span>A4 Portrait &bull; Official Site Daily Report</span>' +
          '</div>' +

          /* Corporate Letterhead */
          '<div class="sdr-letterhead">' +
            '<div class="sdr-logo-box">' +
              '<img src="' + logoSrc + '" alt="Company Logo" />' +
            '</div>' +
            '<div class="sdr-title-box">' +
              '<h3 class="sdr-doc-title">SITE DAILY REPORT</h3>' +
              '<input type="text" class="sdr-doc-subtitle-input" list="unitDeptOptions" ' +
                'data-preview-unit="' + escapeHtml(entry.id) + '" ' +
                'value="' + escapeHtml((entry.unitDepartment || '').trim()) + '" ' +
                'placeholder="Distribution Construction Progress Report (Click to edit unit)" ' +
                'title="Click to edit Unit / Department subtitle (e.g., Project Delivery)" ' +
                'aria-label="Report Unit or Department Subtitle" />' +
              '<div class="sdr-header-pills">' +
                '<span class="sdr-pill">Date: ' + escapeHtml(dateStr) + '</span>' +
                '<span class="sdr-pill ' + (entry.ptwMode === 'shutdown' ? 'sdr-pill-amber' : 'sdr-pill-green') + '">' + escapeHtml(outageMode) + '</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="sdr-brand-divider">' +
            '<span class="sdr-brand-divider-blue"></span>' +
            '<span class="sdr-brand-divider-green"></span>' +
          '</div>' +

          /* Section 1: Basic Info */
          '<div class="sdr-section">' +
            '<div class="sdr-section-bar">1. Basic Info</div>' +
            '<table class="sdr-table">' +
              '<tbody>' +
                '<tr>' +
                  '<td class="sdr-meta-label">Report Date</td>' +
                  '<td class="sdr-meta-val">' + escapeHtml(dateStr) + '</td>' +
                  '<td class="sdr-meta-label">Outage / PTW Mode</td>' +
                  '<td class="sdr-meta-val"><strong>' + escapeHtml(outageMode) + '</strong></td>' +
                '</tr>' +
                '<tr>' +
                  '<td class="sdr-meta-label">Project / Feeder</td>' +
                  '<td class="sdr-meta-val">' + escapeHtml((entry.projectFeeder || '').trim() || '-') + '</td>' +
                  '<td class="sdr-meta-label">PTW / Outage Ref.</td>' +
                  '<td class="sdr-meta-val">' + escapeHtml(ptwRef) + '</td>' +
                '</tr>' +
                '<tr>' +
                  '<td class="sdr-meta-label">Main Activities</td>' +
                  '<td colspan="3" class="sdr-meta-val">' + escapeHtml(activitiesText) + '</td>' +
                '</tr>' +
              '</tbody>' +
            '</table>' +
          '</div>' +

          /* Section 2: Site Staff & Labour Record */
          '<div class="sdr-section">' +
            '<div class="sdr-section-bar">2. Site Staff &amp; Labour Record</div>' +
            '<table class="sdr-table sdr-qty-table">' +
              '<thead>' +
                '<tr>' +
                  '<th style="width:34%;">Role / Manpower</th>' +
                  '<th class="num-col" style="width:14%;">Count</th>' +
                  '<th class="num-col" style="width:14%;">Unit</th>' +
                  '<th style="width:38%;">Group / Details</th>' +
                '</tr>' +
              '</thead>' +
              '<tbody>' + manpowerRowsHtml + '</tbody>' +
            '</table>' +
          '</div>' +

          /* Section 3: Works Done */
          '<div class="sdr-section">' +
            '<div class="sdr-section-bar">3. Works Done</div>' +
            '<table class="sdr-table sdr-qty-table">' +
              '<thead>' +
                '<tr>' +
                  '<th style="width:34%;">Work Scope / Item</th>' +
                  '<th class="num-col" style="width:14%;">Quantity</th>' +
                  '<th class="num-col" style="width:14%;">Unit</th>' +
                  '<th style="width:38%;">Specification / Status</th>' +
                '</tr>' +
              '</thead>' +
              '<tbody>' + qtyRowsHtml + '</tbody>' +
            '</table>' +
          '</div>' +

          /* Section 4: Description & Testing Details */
          '<div class="sdr-section">' +
            '<div class="sdr-section-bar">4. Description &amp; Testing Details</div>' +
            '<div class="sdr-box">' +
              '<div class="sdr-sub-block">' +
                '<div class="sdr-sub-heading">Objective / Goal / Purpose</div>' +
                '<div class="sdr-pre' + ((entry.objective || '').trim() ? '' : ' sdr-muted') + '">' + escapeHtml((entry.objective || '').trim() || '-') + '</div>' +
              '</div>' +
              '<div class="sdr-sub-block">' +
                '<div class="sdr-sub-heading">Site Findings / Work Details / Test Results</div>' +
                '<div class="sdr-pre' + ((entry.findings || '').trim() ? '' : ' sdr-muted') + '">' + escapeHtml((entry.findings || '').trim() || '-') + '</div>' +
              '</div>' +
              '<div class="sdr-sub-block">' +
                '<div class="sdr-sub-heading">Completed Electrical Tests</div>' +
                testsHtml +
              '</div>' +
            '</div>' +
          '</div>' +

          /* Section 5: Weather, Delays & Remarks */
          '<div class="sdr-section">' +
            '<div class="sdr-section-bar">5. Weather, Delays &amp; Site Remarks</div>' +
            '<div class="sdr-box">' +
              '<div class="sdr-sub-block">' +
                '<div class="sdr-sub-heading">Weather / Site Status</div>' +
                weatherHtml +
              '</div>' +
              '<div class="sdr-sub-block">' +
                '<div class="sdr-sub-heading">Additional Remarks</div>' +
                '<div class="sdr-pre' + ((entry.othersRemarks || '').trim() ? '' : ' sdr-muted') + '">' + escapeHtml((entry.othersRemarks || '').trim() || '-') + '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +

          /* Section 6: Signature */
          '<div class="sdr-section">' +
            '<div class="sdr-section-bar">6. Signature</div>' +
            '<table class="sdr-table sdr-sign-table">' +
              '<tbody>' +
                '<tr>' +
                  '<td>' +
                    '<div class="sdr-sign-role">Prepared by (Field Technician)</div>' +
                    '<div class="sdr-sign-space">' +
                      (entry.signatureDataUrl ? '<img class="sdr-sign-img" src="' + entry.signatureDataUrl + '" alt="Technician signature" />' : '') +
                    '</div>' +
                    '<div class="sdr-sign-field"><strong>Name :</strong> ' + escapeHtml(entry.preparedByName || '') + '</div>' +
                    '<div class="sdr-sign-field"><strong>Designation :</strong> ' + escapeHtml(entry.preparedByDesignation || '') + '</div>' +
                    '<div class="sdr-sign-field"><strong>Date :</strong> ' + escapeHtml(entry.preparedByDate || '') + '</div>' +
                  '</td>' +
                  '<td>' +
                    '<div class="sdr-sign-role">Verified by (Project Engineer)</div>' +
                    '<div class="sdr-sign-space"></div>' +
                    '<div class="sdr-sign-field"><strong>Name :</strong> ' + escapeHtml(entry.verifiedByName || '') + '</div>' +
                    '<div class="sdr-sign-field"><strong>Designation :</strong> ' + escapeHtml(entry.verifiedByDesignation || '') + '</div>' +
                    '<div class="sdr-sign-field"><strong>Date :</strong> ' + escapeHtml(entry.verifiedByDate || '') + '</div>' +
                  '</td>' +
                '</tr>' +
              '</tbody>' +
            '</table>' +
          '</div>' +

          photosHtml +
        '</div>'
      );
    }).join('');
  }

  /* ========================================================================
     Modals Management
     ======================================================================== */

  function openModal(id) {
    var modal = document.getElementById(id);
    if (!modal) return;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeModal(id) {
    var modal = document.getElementById(id);
    if (!modal) return;
    modal.hidden = true;
    var anyOpen = document.querySelector('.modal-backdrop:not([hidden])');
    if (!anyOpen) {
      document.body.style.overflow = '';
    }
  }

  function openProfileModal() {
    document.getElementById('profileUnitDept').value = state.profile.unitDepartment || '';
    document.getElementById('profilePrepName').value = state.profile.preparedByName || '';
    document.getElementById('profilePrepDesig').value = state.profile.preparedByDesignation || '';
    document.getElementById('profileVerName').value = state.profile.verifiedByName || '';
    document.getElementById('profileVerDesig').value = state.profile.verifiedByDesignation || '';
    openModal('profileModal');
  }

  function handleSaveProfile() {
    var updated = {
      unitDepartment: document.getElementById('profileUnitDept').value,
      preparedByName: document.getElementById('profilePrepName').value,
      preparedByDesignation: document.getElementById('profilePrepDesig').value,
      verifiedByName: document.getElementById('profileVerName').value,
      verifiedByDesignation: document.getElementById('profileVerDesig').value
    };
    var res = ESDRG.storage.saveProfile(updated);
    if (!res.ok) {
      showToast('Could not save profile to LocalStorage.', 'error');
      return;
    }
    state.profile = res.profile;

    var applyExisting = document.getElementById('profileApplyExisting').checked;
    if (applyExisting) {
      state.entries.forEach(function (entry) {
        if (!entry.unitDepartment && state.profile.unitDepartment) entry.unitDepartment = state.profile.unitDepartment;
        if (!entry.preparedByName && state.profile.preparedByName) entry.preparedByName = state.profile.preparedByName;
        if (!entry.preparedByDesignation && state.profile.preparedByDesignation) entry.preparedByDesignation = state.profile.preparedByDesignation;
        if (!entry.verifiedByName && state.profile.verifiedByName) entry.verifiedByName = state.profile.verifiedByName;
        if (!entry.verifiedByDesignation && state.profile.verifiedByDesignation) entry.verifiedByDesignation = state.profile.verifiedByDesignation;
      });
      scheduleSave(true);
      renderEntries();
    }

    closeModal('profileModal');
    showToast('Default profile saved to device.', 'success');
  }

  function handleClearProfile() {
    state.profile = ESDRG.storage.clearProfile();
    document.getElementById('profileUnitDept').value = '';
    document.getElementById('profilePrepName').value = '';
    document.getElementById('profilePrepDesig').value = '';
    document.getElementById('profileVerName').value = '';
    document.getElementById('profileVerDesig').value = '';
    showToast('Saved profile defaults cleared.', 'success');
  }

  /* ========================================================================
     Export & Web Share Handlers
     ======================================================================== */

  function handleExportPdf() {
    try {
      var filename = ESDRG.pdf.downloadPdf(state.entries);
      showToast('PDF downloaded: ' + filename, 'success');
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Failed to generate PDF.', 'error');
    }
  }

  function handleExportExcel() {
    try {
      ESDRG.excel.downloadExcel(state.entries)
        .then(function (filename) {
          showToast('Excel downloaded: ' + filename, 'success');
        })
        .catch(function (err) {
          console.error(err);
          showToast(err.message || 'Failed to generate Excel file.', 'error');
        });
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Failed to generate Excel file.', 'error');
    }
  }

  function handleShareReport() {
    var summary = ESDRG.format.buildPlainTextSummary(state.entries);
    var shareTitle = 'Site Daily Report';

    // Try Web Share API with generated PDF File first (ideal on mobile WhatsApp / Email)
    if (navigator.share) {
      try {
        var pdfOut = ESDRG.pdf.createPdfBlob(state.entries);
        var pdfFile = new File([pdfOut.blob], pdfOut.filename, { type: 'application/pdf' });
        if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
          navigator.share({
            title: shareTitle,
            text: summary,
            files: [pdfFile]
          }).then(function () {
            showToast('Report shared successfully.', 'success');
          }).catch(function (err) {
            if (err && err.name !== 'AbortError') {
              openShareFallbackModal(summary);
            }
          });
          return;
        }
      } catch (err) {
        // Fall through to fallback modal
      }
    }

    openShareFallbackModal(summary);
  }

  function openShareFallbackModal(summaryText) {
    document.getElementById('shareSummaryText').value = summaryText;
    openModal('shareModal');
  }

  /* ========================================================================
     Entry Actions (Add / Duplicate / Delete / New Report)
     ======================================================================== */

  function addNewDay() {
    var last = state.entries[state.entries.length - 1];
    var nextDate = last ? ESDRG.storage.addDaysIso(last.date, 1) : ESDRG.storage.getTodayIso();
    var entry = ESDRG.storage.createBlankEntry(state.profile, nextDate);
    state.entries.push(entry);
    state.activeEntryId = entry.id;
    scheduleSave(true);
    renderAll();
    showToast('Added Day ' + state.entries.length + ' (' + ESDRG.storage.formatDateDDMMYYYY(entry.date) + ').', 'success');
  }

  function duplicateTargetEntry(sourceId) {
    var source = sourceId ? findEntry(sourceId) : state.entries[state.entries.length - 1];
    if (!source) {
      addNewDay();
      return;
    }
    var last = state.entries[state.entries.length - 1];
    var nextDate = ESDRG.storage.addDaysIso(last.date || source.date, 1);
    var copy = ESDRG.storage.duplicateEntry(source, nextDate);
    state.entries.push(copy);
    state.activeEntryId = copy.id;
    scheduleSave(true);
    renderAll();
    showToast('Duplicated entry to Day ' + state.entries.length + ' (' + ESDRG.storage.formatDateDDMMYYYY(copy.date) + ').', 'success');
  }

  function deleteTargetEntry(entryId) {
    var idx = state.entries.findIndex(function (e) { return e.id === entryId; });
    if (idx === -1) return;

    var confirmMsg = state.entries.length === 1
      ? 'Reset this entry to a clean blank form?'
      : 'Delete Day ' + (idx + 1) + '? This cannot be undone.';
    if (!global.confirm(confirmMsg)) return;

    if (state.entries.length === 1) {
      var fresh = ESDRG.storage.createBlankEntry(state.profile);
      state.entries = [fresh];
      state.activeEntryId = fresh.id;
      showToast('Entry reset to blank.', 'success');
    } else {
      state.entries.splice(idx, 1);
      if (state.activeEntryId === entryId) {
        var nextIdx = Math.max(0, idx - 1);
        state.activeEntryId = state.entries[nextIdx].id;
      }
      showToast('Daily entry deleted.', 'success');
    }
    scheduleSave(true);
    renderAll();
  }

  function handleNewReport() {
    if (!global.confirm('Start a new report? This clears all current daily entries (your Saved Profile defaults are kept).')) {
      return;
    }
    var fresh = ESDRG.storage.createBlankEntry(state.profile);
    state.entries = [fresh];
    state.activeEntryId = fresh.id;
    scheduleSave(true);
    renderAll();
    showToast('Started a fresh report.', 'success');
  }

  /* ========================================================================
     Photo Upload Handling
     ======================================================================== */

  function handlePhotoFiles(entry, fileList) {
    if (!fileList || fileList.length === 0) return;
    var maxPhotos = ESDRG.CONSTANTS.MAX_PHOTOS;
    var remaining = maxPhotos - entry.photos.length;
    if (remaining <= 0) {
      showToast('Maximum of 4 photos per daily entry reached.', 'error');
      return;
    }

    var files = Array.prototype.slice.call(fileList, 0, remaining);
    if (fileList.length > remaining) {
      showToast('Only the first ' + remaining + ' photo(s) were added (max 4 per day).');
    }

    Promise.all(files.map(function (f) {
      return ESDRG.storage.compressImageFile(f);
    })).then(function (compressedList) {
      compressedList.forEach(function (item) {
        entry.photos.push(item);
      });
      scheduleSave(true);
      var photoArea = document.querySelector('[data-photo-area="' + entry.id + '"]');
      if (photoArea) {
        photoArea.innerHTML = buildPhotoSectionHtml(entry);
      }
      renderDayTabs();
      showToast('Added ' + compressedList.length + ' compressed site photo(s).', 'success');
    }).catch(function (err) {
      showToast(err.message || 'Could not process image.', 'error');
    });
  }

  /* ========================================================================
     Delegated Events on Entries Container
     ======================================================================== */

  function bindEntryEvents() {
    var container = document.getElementById('entriesContainer');
    if (!container) return;

    // Input & textarea changes (live in-place state sync without destroying focus)
    container.addEventListener('input', function (e) {
      var card = e.target.closest('.entry-card');
      if (!card) return;
      var entry = findEntry(card.dataset.entryId);
      if (!entry) return;

      var target = e.target;

      if (target.dataset.field) {
        var field = target.dataset.field;
        entry[field] = target.value;
        if (field === 'date' || field === 'projectFeeder') {
          var dateStr = ESDRG.storage.formatDateDDMMYYYY(entry.date) || 'DD/MM/YYYY';
          var pill = card.querySelector('[data-date-pill="' + entry.id + '"]');
          if (pill) pill.textContent = dateStr;
          var meta = card.querySelector('[data-header-meta="' + entry.id + '"]');
          if (meta) {
            meta.textContent = dateStr + (entry.projectFeeder ? ' • ' + entry.projectFeeder : '');
          }
          renderDayTabs();
        }
        scheduleSave(false);
        return;
      }

      if (target.dataset.numField) {
        var numField = target.dataset.numField;
        var val = parseFloat(target.value);
        entry[numField] = isNaN(val) || val < 0 ? 0 : val;
        updateManpowerSummary(card, entry);
        renderTotals();
        scheduleSave(false);
        return;
      }

      if (target.dataset.photoCaption) {
        var photoId = target.dataset.photoCaption;
        var found = entry.photos.find(function (p) { return p.id === photoId; });
        if (found) {
          found.caption = target.value;
          scheduleSave(false);
        }
      }
    });

    // Select & checkbox & file inputs
    container.addEventListener('change', function (e) {
      var card = e.target.closest('.entry-card');
      if (!card) return;
      var entry = findEntry(card.dataset.entryId);
      if (!entry) return;

      var target = e.target;

      if (target.dataset.field === 'poleSize') {
        entry.poleSize = target.value;
        scheduleSave(false);
        return;
      }

      if (target.dataset.toggleArray) {
        var arrName = target.dataset.toggleArray;
        var val = target.value;
        var list = entry[arrName];
        var idx = list.indexOf(val);
        if (target.checked && idx === -1) {
          list.push(val);
        } else if (!target.checked && idx !== -1) {
          list.splice(idx, 1);
        }
        scheduleSave(false);
        return;
      }

      if (target.dataset.photoInput) {
        handlePhotoFiles(entry, target.files);
        target.value = '';
      }
    });

    // Click events (steppers, toggles, chips, buttons)
    container.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      var card = btn.closest('.entry-card');
      if (!card) return;
      var entry = findEntry(card.dataset.entryId);
      if (!entry) return;

      // Duplicate / Delete entry
      if (btn.dataset.duplicateEntry) {
        duplicateTargetEntry(entry.id);
        return;
      }
      if (btn.dataset.deleteEntry) {
        deleteTargetEntry(entry.id);
        return;
      }

      // PTW mode toggle
      if (btn.dataset.ptwMode) {
        entry.ptwMode = btn.dataset.ptwMode;
        scheduleSave(false);
        renderEntries();
        return;
      }

      // Numeric Stepper + / - / quick add
      if (btn.dataset.stepField) {
        var sField = btn.dataset.stepField;
        var delta = parseFloat(btn.dataset.stepDelta) || 0;
        var current = Number(entry[sField]) || 0;
        var next = Math.max(0, Math.round((current + delta) * 100) / 100);
        entry[sField] = next;
        var numInput = card.querySelector('[data-num-field="' + sField + '"]');
        if (numInput) numInput.value = next;
        updateManpowerSummary(card, entry);
        renderTotals();
        scheduleSave(false);
        return;
      }

      // Cable Unit toggle (spans / meters)
      if (btn.dataset.unitField) {
        entry[btn.dataset.unitField] = btn.dataset.unitVal;
        renderTotals();
        scheduleSave(false);
        renderEntries();
        return;
      }

      // Transformer / RMU Status pills (single-select with deselect)
      if (btn.dataset.setStatus) {
        var statusField = btn.dataset.statusField || 'transformerStatus';
        var st = btn.dataset.setStatus;
        entry[statusField] = (entry[statusField] === st) ? '' : st;
        scheduleSave(false);
        renderEntries();
        return;
      }

      // STJ / TJ Voltage level pills (multi-select)
      if (btn.dataset.jointVoltage) {
        var vField = btn.dataset.jointVoltageField;
        var vVal = btn.dataset.jointVoltage;
        if (!Array.isArray(entry[vField])) entry[vField] = [];
        var vIdx = entry[vField].indexOf(vVal);
        if (vIdx === -1) {
          entry[vField].push(vVal);
        } else {
          entry[vField].splice(vIdx, 1);
        }
        btn.classList.toggle('active', vIdx === -1);
        scheduleSave(false);
        return;
      }

      // Activity preset chips
      if (btn.dataset.toggleActivity) {
        var actLabel = btn.dataset.toggleActivity;
        var actIdx = entry.activities.indexOf(actLabel);
        var presetObj = ESDRG.CONSTANTS.ACTIVITY_PRESETS.find(function (a) { return a.label === actLabel; });

        if (actIdx === -1) {
          entry.activities.push(actLabel);
          if (presetObj) {
            var objText = (entry.objective || '').trim();
            if (!objText) {
              entry.objective = presetObj.objectiveText;
            } else if (objText.indexOf(presetObj.objectiveText) === -1) {
              entry.objective = objText + '\n' + presetObj.objectiveText;
            }
          }
        } else {
          entry.activities.splice(actIdx, 1);
        }
        scheduleSave(false);
        renderEntries();
        return;
      }

      // Weather & Delays pills (multi-select)
      if (btn.dataset.toggleWeather) {
        var wLabel = btn.dataset.toggleWeather;
        var wIdx = entry.weatherStatus.indexOf(wLabel);
        if (wIdx === -1) {
          entry.weatherStatus.push(wLabel);
        } else {
          entry.weatherStatus.splice(wIdx, 1);
        }
        btn.classList.toggle('active', wIdx === -1);
        scheduleSave(false);
        return;
      }

      // Remove photo
      if (btn.dataset.removePhoto) {
        var pId = btn.dataset.removePhoto;
        entry.photos = entry.photos.filter(function (p) { return p.id !== pId; });
        var photoArea = card.querySelector('[data-photo-area="' + entry.id + '"]');
        if (photoArea) photoArea.innerHTML = buildPhotoSectionHtml(entry);
        renderDayTabs();
        scheduleSave(true);
        return;
      }

      // Clear signature
      if (btn.dataset.clearSig) {
        var pad = state.signaturePads[entry.id];
        if (pad) pad.clear();
        entry.signatureDataUrl = '';
        scheduleSave(false);
        return;
      }

      // Fill Prepared By Date from Entry Date
      if (btn.dataset.fillPrepDate) {
        var formatted = ESDRG.storage.formatDateDDMMYYYY(entry.date);
        entry.preparedByDate = formatted;
        var inputEl = document.getElementById('prepDate_' + entry.id);
        if (inputEl) inputEl.value = formatted;
        scheduleSave(false);
        return;
      }

      // Quick Save Sign-Off Names & Unit as Default Profile
      if (btn.dataset.saveAsProfile) {
        var res = ESDRG.storage.saveProfile({
          unitDepartment: entry.unitDepartment,
          preparedByName: entry.preparedByName,
          preparedByDesignation: entry.preparedByDesignation,
          verifiedByName: entry.verifiedByName,
          verifiedByDesignation: entry.verifiedByDesignation
        });
        if (res.ok) {
          state.profile = res.profile;
          showToast('Saved current unit & sign-off names as default profile.', 'success');
        }
      }
    });
  }

  /* ========================================================================
     Global UI Wiring & Initialization
     ======================================================================== */

  function bindGlobalEvents() {
    // Day tabs click
    document.getElementById('dayTabsContainer').addEventListener('click', function (e) {
      var tab = e.target.closest('[data-select-day]');
      if (!tab) return;
      state.activeEntryId = tab.dataset.selectDay;
      if (state.showAllDays) {
        renderDayTabs();
        var card = document.querySelector('.entry-card[data-entry-id="' + state.activeEntryId + '"]');
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        renderDayTabs();
        renderEntries();
      }
    });

    // Multi-day buttons
    document.getElementById('btnAddDay').addEventListener('click', addNewDay);
    document.getElementById('btnDuplicateLast').addEventListener('click', function () {
      duplicateTargetEntry(state.activeEntryId);
    });
    document.getElementById('btnToggleViewMode').addEventListener('click', function () {
      state.showAllDays = !state.showAllDays;
      renderDayTabs();
      renderEntries();
    });
    document.getElementById('btnNewReport').addEventListener('click', handleNewReport);

    // Header & Footer modals
    document.getElementById('btnOpenProfile').addEventListener('click', openProfileModal);
    document.getElementById('btnSaveProfile').addEventListener('click', handleSaveProfile);
    document.getElementById('btnClearProfile').addEventListener('click', handleClearProfile);
    document.getElementById('btnOpenAbout').addEventListener('click', function () { openModal('aboutModal'); });
    document.getElementById('btnFooterAbout').addEventListener('click', function () { openModal('aboutModal'); });

    // Export / Preview / Share buttons
    document.getElementById('btnPreview').addEventListener('click', function () {
      renderPreviewModal();
      openModal('previewModal');
    });
    document.getElementById('btnExportPdf').addEventListener('click', handleExportPdf);
    document.getElementById('btnExportExcel').addEventListener('click', handleExportExcel);
    document.getElementById('btnShareReport').addEventListener('click', handleShareReport);

    // Preview Modal actions
    document.getElementById('previewSheetsContainer').addEventListener('input', function (e) {
      var target = e.target;
      if (target && target.dataset && target.dataset.previewUnit) {
        var entry = findEntry(target.dataset.previewUnit);
        if (entry) {
          entry.unitDepartment = target.value;
          var formInput = document.getElementById('unit_' + entry.id);
          if (formInput) formInput.value = target.value;
          scheduleSave(false);
        }
      }
    });
    document.getElementById('btnPreviewPdf').addEventListener('click', handleExportPdf);
    document.getElementById('btnPreviewExcel').addEventListener('click', handleExportExcel);
    document.getElementById('btnPreviewShare').addEventListener('click', handleShareReport);

    // Share Fallback Modal actions
    document.getElementById('btnShareDownloadPdf').addEventListener('click', handleExportPdf);
    document.getElementById('btnShareWhatsapp').addEventListener('click', function () {
      var text = document.getElementById('shareSummaryText').value;
      global.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
    });
    document.getElementById('btnShareEmail').addEventListener('click', function () {
      var text = document.getElementById('shareSummaryText').value;
      var subject = 'Site Daily Report';
      global.location.href = 'mailto:?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
    });
    document.getElementById('btnShareCopyText').addEventListener('click', function () {
      var textEl = document.getElementById('shareSummaryText');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(textEl.value).then(function () {
          showToast('Report summary copied to clipboard.', 'success');
        });
      } else {
        textEl.select();
        document.execCommand('copy');
        showToast('Report summary copied.', 'success');
      }
    });

    // Modal close buttons & backdrop click & Escape key
    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeModal(btn.dataset.closeModal);
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(function (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) {
          closeModal(backdrop.id);
        }
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop:not([hidden])').forEach(function (m) {
          closeModal(m.id);
        });
      }
    });

    // Online / offline status indicators
    global.addEventListener('online', function () {
      updateSaveStatus('saved', 'Online • Saved');
    });
    global.addEventListener('offline', function () {
      updateSaveStatus('offline', 'Offline • Saved Locally');
    });

    // Resize signature pads cleanly on orientation change
    var resizeTimer = null;
    global.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        Object.keys(state.signaturePads).forEach(function (id) {
          if (state.signaturePads[id] && state.signaturePads[id].resize) {
            state.signaturePads[id].resize();
          }
        });
      }, 220);
    });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (global.location.protocol === 'https:') {
      navigator.serviceWorker.register('./sw.js').catch(function () {
        // Silent fail if running in restricted context
      });
    } else if (global.location.hostname === 'localhost' || global.location.hostname === '127.0.0.1') {
      // Unregister any stale local dev service workers so edits always reflect immediately
      navigator.serviceWorker.getRegistrations().then(function (regs) {
        regs.forEach(function (reg) { reg.unregister(); });
      }).catch(function () {});
    }
  }

  function init() {
    state.profile = ESDRG.storage.loadProfile();
    state.entries = ESDRG.storage.loadEntries(state.profile);
    state.activeEntryId = state.entries[0] ? state.entries[0].id : null;

    bindEntryEvents();
    bindGlobalEvents();
    renderAll();
    updateSaveStatus('saved', navigator.onLine ? 'Saved Offline' : 'Offline • Saved Locally');
    registerServiceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);

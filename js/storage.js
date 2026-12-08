(function (global) {
  'use strict';

  var ESDRG = (global.ESDRG = global.ESDRG || {});

  var STORAGE_KEYS = {
    ENTRIES: 'esdrg_entries_v1',
    PROFILE: 'esdrg_profile_v1',
    UI_PREFS: 'esdrg_ui_prefs_v1'
  };

  var CONSTANTS = {
    POLE_SIZES: ['9m', '10m', '12m', 'N/A'],
    JOINT_VOLTAGES: ['11kV', '33kV', 'LV'],
    EQUIPMENT_STATUSES: ['Installed Only', 'Wired & Tested', 'Commissioned'],
    ACTIVITY_PRESETS: [
      { label: 'Pole Erection', objectiveText: 'Excavation, pole erection, plumbing, and backfilling works.' },
      { label: 'AAC-ABC Stringing', objectiveText: 'AAC conductor dismantling and ABC aerial bundled cable stringing, tensioning, and clamping.' },
      { label: '11kV Cable Jointing', objectiveText: '11kV HV underground cable preparation, STJ/TJ jointing, and insulation reinstatement.' },
      { label: 'Transformer & RMU Installation', objectiveText: 'Distribution transformer and RMU installation, termination, earthing, and functional verification.' },
      { label: 'Testing & Commissioning', objectiveText: 'Pre-commissioning electrical testing (IR, continuity, earth resistance, phase sequence) and energization readiness.' }
    ],
    TEST_OPTIONS: [
      'IR / Megger Test',
      'Continuity Test',
      'Earth Resistance',
      'Phase Sequence'
    ],
    WEATHER_PILLS: [
      { label: 'Clear Weather', type: 'clear' },
      { label: 'Heavy Rain / Lightning', type: 'delay' },
      { label: 'Material Shortage', type: 'delay' },
      { label: 'Access / ROW Issue', type: 'delay' },
      { label: 'Outage Postponed', type: 'delay' }
    ],
    MAX_PHOTOS: 4
  };

  function generateId(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function getTodayIso() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function addDaysIso(isoDate, days) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
      return getTodayIso();
    }
    var parts = isoDate.split('-').map(Number);
    var d = new Date(parts[0], parts[1] - 1, parts[2]);
    d.setDate(d.getDate() + (days || 0));
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function formatDateDDMMYYYY(isoDate) {
    if (!isoDate) return '';
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(isoDate)) return isoDate;
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate).trim());
    if (!match) return String(isoDate);
    return match[3] + '/' + match[2] + '/' + match[1];
  }

  function createEmptyProfile() {
    return {
      unitDepartment: '',
      preparedByName: '',
      preparedByDesignation: '',
      verifiedByName: '',
      verifiedByDesignation: ''
    };
  }

  function loadProfile() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEYS.PROFILE);
      if (!raw) return createEmptyProfile();
      var parsed = JSON.parse(raw);
      return Object.assign(createEmptyProfile(), parsed || {});
    } catch (err) {
      return createEmptyProfile();
    }
  }

  function saveProfile(profile) {
    var clean = {
      unitDepartment: String(profile.unitDepartment || '').trim(),
      preparedByName: String(profile.preparedByName || '').trim(),
      preparedByDesignation: String(profile.preparedByDesignation || '').trim(),
      verifiedByName: String(profile.verifiedByName || '').trim(),
      verifiedByDesignation: String(profile.verifiedByDesignation || '').trim()
    };
    try {
      global.localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(clean));
      return { ok: true, profile: clean };
    } catch (err) {
      return { ok: false, error: err };
    }
  }

  function clearProfile() {
    try {
      global.localStorage.removeItem(STORAGE_KEYS.PROFILE);
    } catch (err) {
      // ignore
    }
    return createEmptyProfile();
  }

  function createBlankEntry(profile, overrideDateIso) {
    var prof = profile || createEmptyProfile();
    return {
      id: generateId('day'),
      date: overrideDateIso || getTodayIso(),
      unitDepartment: prof.unitDepartment || '',
      projectFeeder: '',
      ptwMode: 'non-shutdown', // 'shutdown' | 'non-shutdown'
      ptwRef: '',

      staffEngineer: 0,
      staffTechnician: 0,
      staffAssistantTech: 0,
      contractorWorkers: 0,
      contractorName: '',
      contractorRemarks: '',

      polesInstalled: 0,
      poleSize: 'N/A',

      abcStrung: 0,
      abcUnit: 'spans', // 'spans' | 'meters'

      aacDismantled: 0,
      aacUnit: 'spans', // 'spans' | 'meters'

      stjCount: 0,
      stjVoltages: [],
      stjComment: '',
      tjCount: 0,
      tjVoltages: [],
      tjComment: '',

      transformerCount: 0,
      transformerType: '',
      transformerSize: '',
      transformerStatus: '',

      rmuCount: 0,
      rmuType: '',
      rmuSize: '',
      rmuStatus: '',

      earthingRodCount: 0,
      earthingRodSpec: '',

      activities: [],
      objective: '',
      findings: '',
      completedTests: [],
      testRemarks: '',
      weatherStatus: [],
      othersRemarks: '',

      photos: [],

      preparedByName: prof.preparedByName || '',
      preparedByDesignation: prof.preparedByDesignation || '',
      preparedByDate: '',
      signatureDataUrl: '',

      verifiedByName: prof.verifiedByName || '',
      verifiedByDesignation: prof.verifiedByDesignation || '',
      verifiedByDate: ''
    };
  }

  function normalizeEntry(raw, profile) {
    var base = createBlankEntry(profile || createEmptyProfile());
    var merged = Object.assign(base, raw || {});
    merged.id = merged.id || generateId('day');
    merged.unitDepartment = String(merged.unitDepartment || '');
    merged.staffEngineer = Math.max(0, Number(merged.staffEngineer) || 0);
    merged.staffTechnician = Math.max(0, Number(merged.staffTechnician) || 0);
    merged.staffAssistantTech = Math.max(0, Number(merged.staffAssistantTech) || 0);
    merged.contractorWorkers = Math.max(0, Number(merged.contractorWorkers) || 0);
    merged.contractorName = String(merged.contractorName || '');
    merged.contractorRemarks = String(merged.contractorRemarks || '');
    merged.polesInstalled = Math.max(0, Number(merged.polesInstalled) || 0);
    merged.abcStrung = Math.max(0, Number(merged.abcStrung) || 0);
    merged.aacDismantled = Math.max(0, Number(merged.aacDismantled) || 0);
    // Migrate legacy combined cableJointing into separated STJ / TJ counts if present
    if (raw && raw.stjCount === undefined && raw.tjCount === undefined && Number(raw.cableJointing) > 0) {
      var legacyTypes = Array.isArray(raw.jointTypes) ? raw.jointTypes : [];
      var onlyTerm = legacyTypes.length === 1 && legacyTypes[0] === 'Termination';
      merged.stjCount = onlyTerm ? 0 : Math.max(0, Number(raw.cableJointing) || 0);
      merged.tjCount = onlyTerm ? Math.max(0, Number(raw.cableJointing) || 0) : 0;
    } else {
      merged.stjCount = Math.max(0, Number(merged.stjCount) || 0);
      merged.tjCount = Math.max(0, Number(merged.tjCount) || 0);
    }
    merged.stjVoltages = Array.isArray(merged.stjVoltages) ? merged.stjVoltages : [];
    merged.stjComment = String(merged.stjComment || '');
    merged.tjVoltages = Array.isArray(merged.tjVoltages) ? merged.tjVoltages : [];
    merged.tjComment = String(merged.tjComment || '');
    merged.transformerCount = Math.max(0, Number(merged.transformerCount) || 0);
    merged.transformerType = String(merged.transformerType || '');
    merged.transformerSize = String(merged.transformerSize || '');
    merged.transformerStatus = String(merged.transformerStatus || '');
    merged.rmuCount = Math.max(0, Number(merged.rmuCount) || 0);
    merged.rmuType = String(merged.rmuType || '');
    merged.rmuSize = String(merged.rmuSize || '');
    merged.rmuStatus = String(merged.rmuStatus || '');
    merged.earthingRodCount = Math.max(0, Number(merged.earthingRodCount) || 0);
    merged.earthingRodSpec = String(merged.earthingRodSpec || '');
    merged.activities = Array.isArray(merged.activities) ? merged.activities : [];
    merged.completedTests = Array.isArray(merged.completedTests) ? merged.completedTests : [];
    merged.testRemarks = String(merged.testRemarks || '');
    merged.weatherStatus = Array.isArray(merged.weatherStatus) ? merged.weatherStatus : [];
    merged.photos = Array.isArray(merged.photos) ? merged.photos.slice(0, CONSTANTS.MAX_PHOTOS) : [];
    return merged;
  }

  function duplicateEntry(sourceEntry, nextDateIso) {
    var clone = JSON.parse(JSON.stringify(sourceEntry));
    clone.id = generateId('day');
    clone.date = nextDateIso || addDaysIso(sourceEntry.date, 1);
    // Keep project/feeder, PTW mode, units, pole size, activities, objective, sign-off names & signature
    // Clear yesterday's photos and verified date so technician captures today's fresh evidence
    clone.photos = [];
    clone.verifiedByDate = '';
    if (clone.preparedByDate) {
      clone.preparedByDate = formatDateDDMMYYYY(clone.date);
    }
    return clone;
  }

  function loadEntries(profile) {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEYS.ENTRIES);
      if (!raw) return [createBlankEntry(profile)];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return [createBlankEntry(profile)];
      }
      return parsed.map(function (item) {
        return normalizeEntry(item, profile);
      });
    } catch (err) {
      return [createBlankEntry(profile)];
    }
  }

  function saveEntries(entries) {
    try {
      global.localStorage.setItem(STORAGE_KEYS.ENTRIES, JSON.stringify(entries));
      return { ok: true, timestamp: new Date() };
    } catch (err) {
      return { ok: false, error: err, quotaExceeded: err && (err.name === 'QuotaExceededError' || err.code === 22) };
    }
  }

  /**
   * Client-side photo compression using HTML5 Canvas.
   * Keeps photos crisp on A4 PDF while keeping LocalStorage small & PDF export fast.
   */
  function compressImageFile(file, options) {
    var opts = Object.assign({ maxDimension: 1000, quality: 0.72 }, options || {});
    return new Promise(function (resolve, reject) {
      if (!file || !file.type || file.type.indexOf('image/') !== 0) {
        reject(new Error('Unsupported file type. Please select an image.'));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () {
        reject(new Error('Failed to read image file.'));
      };
      reader.onload = function (ev) {
        var img = new Image();
        img.onerror = function () {
          reject(new Error('Could not decode selected image.'));
        };
        img.onload = function () {
          var width = img.naturalWidth || img.width;
          var height = img.naturalHeight || img.height;
          var scale = Math.min(1, opts.maxDimension / Math.max(width, height));
          var targetW = Math.max(1, Math.round(width * scale));
          var targetH = Math.max(1, Math.round(height * scale));

          var canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          var ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);

          var dataUrl = canvas.toDataURL('image/jpeg', opts.quality);
          resolve({
            id: generateId('img'),
            dataUrl: dataUrl,
            caption: '',
            width: targetW,
            height: targetH
          });
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  ESDRG.CONSTANTS = CONSTANTS;
  ESDRG.storage = {
    generateId: generateId,
    getTodayIso: getTodayIso,
    addDaysIso: addDaysIso,
    formatDateDDMMYYYY: formatDateDDMMYYYY,
    createEmptyProfile: createEmptyProfile,
    loadProfile: loadProfile,
    saveProfile: saveProfile,
    clearProfile: clearProfile,
    createBlankEntry: createBlankEntry,
    normalizeEntry: normalizeEntry,
    duplicateEntry: duplicateEntry,
    loadEntries: loadEntries,
    saveEntries: saveEntries,
    compressImageFile: compressImageFile
  };
})(window);

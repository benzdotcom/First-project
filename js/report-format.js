(function (global) {
  'use strict';

  var ESDRG = (global.ESDRG = global.ESDRG || {});

  function formatNumber(n) {
    var num = Number(n) || 0;
    return Number.isInteger(num) ? String(num) : String(Math.round(num * 100) / 100);
  }

  function formatTopicLine(entry) {
    var feeder = (entry.projectFeeder || '').trim();
    var activities = Array.isArray(entry.activities) ? entry.activities.filter(Boolean).join(', ') : '';
    if (feeder && activities) {
      return feeder + ' - ' + activities;
    }
    return feeder || activities || '';
  }

  function formatUnitLabel(val, unit) {
    var num = Number(val) || 0;
    if (unit === 'meters') {
      return formatNumber(num) + ' m';
    }
    return formatNumber(num) + (num === 1 ? ' span' : ' spans');
  }

  function formatReportSubtitle(entry) {
    var unit = entry && entry.unitDepartment ? String(entry.unitDepartment).trim() : '';
    return unit || 'Distribution Construction Progress Report';
  }

  function formatOutageMode(entry) {
    return entry.ptwMode === 'shutdown' ? 'Shutdown / PTW' : 'Non-Shutdown';
  }

  function formatPtwReferenceOnly(entry) {
    var ref = (entry.ptwRef || '').trim();
    if (ref) return ref;
    return entry.ptwMode === 'shutdown' ? 'Ref Pending' : 'N/A';
  }

  function formatEquipmentSpec(type, size, status) {
    var parts = [];
    var t = String(type || '').trim();
    var s = String(size || '').trim();
    var st = String(status || '').trim();
    if (t) parts.push('Type: ' + t);
    if (s) parts.push('Size: ' + s);
    if (st) parts.push(st);
    return parts.length > 0 ? parts.join(' | ') : 'N/A';
  }

  function formatJointDetail(voltages, comment) {
    var details = [];
    if (Array.isArray(voltages) && voltages.length > 0) {
      var vText = voltages.map(function (v) { return String(v || '').trim(); }).filter(Boolean).join(', ');
      if (vText) details.push(vText);
    }
    var note = String(comment || '').trim();
    if (note) {
      details.push(note);
    }
    return details.join(' | ');
  }

  function formatJointSpec(baseLabel, voltages, comment) {
    var detail = formatJointDetail(voltages, comment);
    return detail ? (baseLabel + ' (' + detail + ')') : baseLabel;
  }

  function getManpowerSummary(entry) {
    var eng = Math.max(0, Number(entry.staffEngineer) || 0);
    var tech = Math.max(0, Number(entry.staffTechnician) || 0);
    var asst = Math.max(0, Number(entry.staffAssistantTech) || 0);
    var staffTotal = eng + tech + asst;
    var contractor = Math.max(0, Number(entry.contractorWorkers) || 0);
    return {
      engineer: eng,
      technician: tech,
      assistantTech: asst,
      staffTotal: staffTotal,
      contractorWorkers: contractor,
      totalPersonnel: staffTotal + contractor
    };
  }

  function formatContractorDetails(entry) {
    var parts = [];
    var name = String(entry.contractorName || '').trim();
    var remarks = String(entry.contractorRemarks || '').trim();
    if (name) parts.push(name);
    if (remarks) parts.push(remarks);
    return parts.length > 0 ? parts.join(' | ') : 'Contractor Workers';
  }

  function getManpowerRows(entry) {
    var mp = getManpowerSummary(entry);
    return [
      {
        item: 'Engineer',
        qty: mp.engineer,
        qtyText: formatNumber(mp.engineer),
        unit: 'nos.',
        spec: 'Site Staff'
      },
      {
        item: 'Technician',
        qty: mp.technician,
        qtyText: formatNumber(mp.technician),
        unit: 'nos.',
        spec: 'Site Staff'
      },
      {
        item: 'Assistant Tech',
        qty: mp.assistantTech,
        qtyText: formatNumber(mp.assistantTech),
        unit: 'nos.',
        spec: 'Site Staff'
      },
      {
        item: 'Contractor Workers',
        qty: mp.contractorWorkers,
        qtyText: formatNumber(mp.contractorWorkers),
        unit: 'nos.',
        spec: formatContractorDetails(entry)
      },
      {
        item: 'Total On-Site Personnel',
        qty: mp.totalPersonnel,
        qtyText: formatNumber(mp.totalPersonnel),
        unit: 'nos.',
        spec: 'Site Staff: ' + formatNumber(mp.staffTotal) + ' | Contractor: ' + formatNumber(mp.contractorWorkers),
        isTotal: true
      }
    ];
  }

  function formatManpowerLine(entry) {
    var mp = getManpowerSummary(entry);
    var hasExtra = Boolean((entry.contractorName || '').trim() || (entry.contractorRemarks || '').trim());
    var cExtra = hasExtra ? ' (' + formatContractorDetails(entry) + ')' : '';
    return (
      'SITE STAFF & LABOUR: Engineer: ' + formatNumber(mp.engineer) +
      ' | Technician: ' + formatNumber(mp.technician) +
      ' | Assistant Tech: ' + formatNumber(mp.assistantTech) +
      ' | Contractor Workers: ' + formatNumber(mp.contractorWorkers) + cExtra +
      ' | Total: ' + formatNumber(mp.totalPersonnel)
    );
  }

  function getQuantityRows(entry) {
    return [
      {
        item: 'Poles Installed',
        qty: Number(entry.polesInstalled) || 0,
        qtyText: formatNumber(entry.polesInstalled),
        unit: 'nos.',
        spec: 'Pole Size: ' + (entry.poleSize || 'N/A')
      },
      {
        item: 'ABC Cable Strung',
        qty: Number(entry.abcStrung) || 0,
        qtyText: formatNumber(entry.abcStrung),
        unit: entry.abcUnit === 'meters' ? 'meters' : 'spans',
        spec: 'Aerial Bundled Cable'
      },
      {
        item: 'AAC Cable Dismantled',
        qty: Number(entry.aacDismantled) || 0,
        qtyText: formatNumber(entry.aacDismantled),
        unit: entry.aacUnit === 'meters' ? 'meters' : 'spans',
        spec: 'Bare Conductor Dismantling'
      },
      {
        item: 'Cable Jointing (STJ)',
        qty: Number(entry.stjCount) || 0,
        qtyText: formatNumber(entry.stjCount),
        unit: 'nos.',
        spec: formatJointSpec('Straight-Through Joint', entry.stjVoltages, entry.stjComment)
      },
      {
        item: 'Cable Jointing (TJ)',
        qty: Number(entry.tjCount) || 0,
        qtyText: formatNumber(entry.tjCount),
        unit: 'nos.',
        spec: formatJointSpec('Termination Joint', entry.tjVoltages, entry.tjComment)
      },
      {
        item: 'Transformer',
        qty: Number(entry.transformerCount) || 0,
        qtyText: formatNumber(entry.transformerCount),
        unit: 'units',
        spec: formatEquipmentSpec(entry.transformerType, entry.transformerSize, entry.transformerStatus)
      },
      {
        item: 'RMU (Ring Main Unit)',
        qty: Number(entry.rmuCount) || 0,
        qtyText: formatNumber(entry.rmuCount),
        unit: 'units',
        spec: formatEquipmentSpec(entry.rmuType, entry.rmuSize, entry.rmuStatus)
      },
      {
        item: 'Earthing Rod',
        qty: Number(entry.earthingRodCount) || 0,
        qtyText: formatNumber(entry.earthingRodCount),
        unit: 'nos.',
        spec: (entry.earthingRodSpec || '').trim() || 'Earthing System'
      }
    ];
  }

  function formatDailyOutputLine(entry) {
    var poles = formatNumber(entry.polesInstalled);
    var poleSize = entry.poleSize || 'N/A';
    var abcText = formatUnitLabel(entry.abcStrung, entry.abcUnit);
    var aacText = formatUnitLabel(entry.aacDismantled, entry.aacUnit);
    var stj = formatNumber(entry.stjCount);
    var stjDetail = formatJointDetail(entry.stjVoltages, entry.stjComment);
    var tj = formatNumber(entry.tjCount);
    var tjDetail = formatJointDetail(entry.tjVoltages, entry.tjComment);
    var txCount = Number(entry.transformerCount) || 0;
    var txSpec = formatEquipmentSpec(entry.transformerType, entry.transformerSize, entry.transformerStatus);
    var rmuCount = Number(entry.rmuCount) || 0;
    var rmuSpec = formatEquipmentSpec(entry.rmuType, entry.rmuSize, entry.rmuStatus);
    var earthingRods = formatNumber(entry.earthingRodCount);
    var earthingSpec = (entry.earthingRodSpec || '').trim();

    return (
      'WORKS DONE: Poles Installed: ' + poles + ' nos (' + poleSize + ')' +
      ' | ABC Strung: ' + abcText +
      ' | AAC Dismantled: ' + aacText +
      ' | STJ: ' + stj + ' nos' + (stjDetail ? ' (' + stjDetail + ')' : '') +
      ' | TJ: ' + tj + ' nos' + (tjDetail ? ' (' + tjDetail + ')' : '') +
      ' | Transformer: ' + formatNumber(txCount) + ' ' + (txCount === 1 ? 'unit' : 'units') + ' (' + txSpec + ')' +
      ' | RMU: ' + formatNumber(rmuCount) + ' ' + (rmuCount === 1 ? 'unit' : 'units') + ' (' + rmuSpec + ')' +
      ' | Earthing Rod: ' + earthingRods + ' nos' + (earthingSpec ? ' (' + earthingSpec + ')' : '')
    );
  }

  function formatCompletedTestsText(entry) {
    var parts = [];
    if (entry.completedTests && entry.completedTests.length > 0) {
      parts.push(entry.completedTests.map(function (t) { return '[X] ' + t; }).join('    '));
    }
    var notes = String(entry.testRemarks || '').trim();
    if (notes) {
      parts.push(notes);
    }
    return parts.length > 0 ? parts.join('\n') : 'None recorded';
  }

  function formatCompletedTestsLine(entry) {
    var parts = [];
    if (entry.completedTests && entry.completedTests.length > 0) {
      parts.push(entry.completedTests.join(', '));
    }
    var notes = String(entry.testRemarks || '').trim();
    if (notes) {
      parts.push(notes);
    }
    if (parts.length === 0) {
      return '';
    }
    return 'Completed Tests: ' + parts.join(' | ');
  }

  function formatPtwValue(entry) {
    var ref = (entry.ptwRef || '').trim();
    if (entry.ptwMode === 'shutdown') {
      return ref ? ref : 'Shutdown / PTW (Ref Pending)';
    }
    return ref ? 'Non-Shutdown (' + ref + ')' : 'Non-Shutdown';
  }

  function formatOthersMetaLine(entry) {
    var weather = (entry.weatherStatus && entry.weatherStatus.length > 0)
      ? entry.weatherStatus.join(', ')
      : 'Normal / Not Specified';
    return 'Weather/Status: ' + weather + ' | PTW: ' + formatPtwValue(entry);
  }

  function computeTotals(entries) {
    var totals = {
      daysCount: entries.length,
      polesInstalled: 0,
      polesBySize: { '9m': 0, '10m': 0, '12m': 0, 'N/A': 0 },
      abcSpans: 0,
      abcMeters: 0,
      aacSpans: 0,
      aacMeters: 0,
      stjCount: 0,
      tjCount: 0,
      cableJointing: 0,
      transformers: 0,
      rmus: 0,
      earthingRods: 0
    };

    entries.forEach(function (e) {
      var poles = Number(e.polesInstalled) || 0;
      totals.polesInstalled += poles;
      var sizeKey = totals.polesBySize.hasOwnProperty(e.poleSize) ? e.poleSize : 'N/A';
      totals.polesBySize[sizeKey] += poles;

      var abc = Number(e.abcStrung) || 0;
      if (e.abcUnit === 'meters') totals.abcMeters += abc;
      else totals.abcSpans += abc;

      var aac = Number(e.aacDismantled) || 0;
      if (e.aacUnit === 'meters') totals.aacMeters += aac;
      else totals.aacSpans += aac;

      var stj = Number(e.stjCount) || 0;
      var tj = Number(e.tjCount) || 0;
      totals.stjCount += stj;
      totals.tjCount += tj;
      totals.cableJointing += stj + tj;
      totals.transformers += Number(e.transformerCount) || 0;
      totals.rmus += Number(e.rmuCount) || 0;
      totals.earthingRods += Number(e.earthingRodCount) || 0;
    });

    return totals;
  }

  function formatCombinedCableTotal(spans, meters) {
    var parts = [];
    if (spans > 0) parts.push(formatNumber(spans) + ' sp');
    if (meters > 0) parts.push(formatNumber(meters) + ' m');
    if (parts.length === 0) return '0';
    return parts.join(' + ');
  }

  function slugifyFilenamePart(str, maxLen) {
    return String(str || '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, maxLen || 32);
  }

  function buildReportFilename(entries, extension) {
    var list = Array.isArray(entries) ? entries : [];
    var first = list[0];
    var feederSlug = slugifyFilenamePart(first && first.projectFeeder, 32) || 'Site_Progress';
    var rawName = '';
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].preparedByName && String(list[i].preparedByName).trim()) {
        rawName = String(list[i].preparedByName).trim();
        break;
      }
    }
    var nameSlug = slugifyFilenamePart(rawName, 28);
    var datePart = first && first.date ? first.date : ESDRG.storage.getTodayIso();
    var parts = ['Site_Daily_Report', feederSlug];
    if (nameSlug) parts.push(nameSlug);
    parts.push(datePart);
    return parts.join('_') + '.' + extension;
  }

  function buildPlainTextSummary(entries) {
    var totals = computeTotals(entries);
    var lines = ['SITE DAILY REPORT SUMMARY'];
    lines.push('Entries: ' + entries.length + (entries.length === 1 ? ' day' : ' days'));
    lines.push('----------------------------------------');

    entries.forEach(function (entry, idx) {
      var dateStr = ESDRG.storage.formatDateDDMMYYYY(entry.date) || '-';
      lines.push('Day ' + (idx + 1) + ' (' + dateStr + ') — ' + (formatTopicLine(entry) || 'Site Progress'));
      lines.push(formatManpowerLine(entry));
      lines.push(formatDailyOutputLine(entry));
      if (entry.findings && entry.findings.trim()) {
        lines.push('Details: ' + entry.findings.trim());
      }
      var tests = formatCompletedTestsLine(entry);
      if (tests) lines.push(tests);
      lines.push(formatOthersMetaLine(entry));
      lines.push('');
    });

    if (entries.length > 1) {
      lines.push('CUMULATIVE TOTALS:');
      lines.push(
        'Poles: ' + formatNumber(totals.polesInstalled) + ' nos | ' +
        'ABC Strung: ' + formatCombinedCableTotal(totals.abcSpans, totals.abcMeters) + ' | ' +
        'AAC Dismantled: ' + formatCombinedCableTotal(totals.aacSpans, totals.aacMeters) + ' | ' +
        'STJ: ' + formatNumber(totals.stjCount) + ' nos | ' +
        'TJ: ' + formatNumber(totals.tjCount) + ' nos | ' +
        'Transformer: ' + formatNumber(totals.transformers) + ' units | ' +
        'RMU: ' + formatNumber(totals.rmus) + ' units | ' +
        'Earthing Rod: ' + formatNumber(totals.earthingRods) + ' nos'
      );
    }

    return lines.join('\n');
  }

  ESDRG.format = {
    formatNumber: formatNumber,
    formatTopicLine: formatTopicLine,
    formatUnitLabel: formatUnitLabel,
    formatReportSubtitle: formatReportSubtitle,
    formatOutageMode: formatOutageMode,
    formatPtwReferenceOnly: formatPtwReferenceOnly,
    formatJointDetail: formatJointDetail,
    getManpowerSummary: getManpowerSummary,
    getManpowerRows: getManpowerRows,
    formatManpowerLine: formatManpowerLine,
    getQuantityRows: getQuantityRows,
    formatDailyOutputLine: formatDailyOutputLine,
    formatCompletedTestsText: formatCompletedTestsText,
    formatCompletedTestsLine: formatCompletedTestsLine,
    formatPtwValue: formatPtwValue,
    formatOthersMetaLine: formatOthersMetaLine,
    computeTotals: computeTotals,
    formatCombinedCableTotal: formatCombinedCableTotal,
    buildReportFilename: buildReportFilename,
    buildPlainTextSummary: buildPlainTextSummary
  };
})(window);

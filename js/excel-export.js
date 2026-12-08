(function (global) {
  'use strict';

  var ESDRG = (global.ESDRG = global.ESDRG || {});

  // Sabah Electricity Corporate Brand Palette (ARGB)
  var ARGB_BLUE = 'FF0B4A8B';
  var ARGB_GREEN = 'FF2EAD61';
  var ARGB_GREEN_DARK = 'FF166534';
  var ARGB_SOFT_BLUE = 'FFEBF3FC';
  var ARGB_SOFT_GREEN = 'FFE8F8EE';
  var ARGB_SOFT_GRAY = 'FFF1F5F9';
  var ARGB_STRIPE = 'FFF8FAFC';
  var ARGB_BORDER = 'FFCBD5E1';
  var ARGB_TEXT = 'FF0F172A';
  var ARGB_MUTED = 'FF64748B';
  var ARGB_WHITE = 'FFFFFFFF';

  var CELL_BORDER = {
    top: { style: 'thin', color: { argb: ARGB_BORDER } },
    left: { style: 'thin', color: { argb: ARGB_BORDER } },
    bottom: { style: 'thin', color: { argb: ARGB_BORDER } },
    right: { style: 'thin', color: { argb: ARGB_BORDER } }
  };

  function ensureExcelJs() {
    if (!global.ExcelJS) {
      throw new Error('ExcelJS library is not loaded yet. Please reload and try again.');
    }
    return global.ExcelJS;
  }

  function sanitizeSheetName(name, usedNames) {
    var clean = String(name || 'Entry')
      .replace(/[\\/*?:[\]]/g, '-')
      .trim()
      .slice(0, 31);
    if (!clean) clean = 'Entry';
    var candidate = clean;
    var counter = 2;
    while (usedNames[candidate.toLowerCase()]) {
      var suffix = ' (' + counter + ')';
      candidate = clean.slice(0, 31 - suffix.length) + suffix;
      counter++;
    }
    usedNames[candidate.toLowerCase()] = true;
    return candidate;
  }

  function estimateWrappedLines(text, charsPerLine) {
    var raw = String(text || '');
    if (!raw) return 1;
    var paragraphs = raw.replace(/\r\n/g, '\n').split('\n');
    var total = 0;
    paragraphs.forEach(function (p) {
      if (!p.length) total += 1;
      else total += Math.max(1, Math.ceil(p.length / charsPerLine));
    });
    return total;
  }

  function applyBorders(sheet, r1, r2, c1, c2) {
    for (var r = r1; r <= r2; r++) {
      for (var c = c1; c <= c2; c++) {
        sheet.getCell(r, c).border = CELL_BORDER;
      }
    }
  }

  function addSectionBar(sheet, rowNum, title) {
    sheet.mergeCells(rowNum, 1, rowNum, 4);
    var cell = sheet.getCell(rowNum, 1);
    cell.value = title.toUpperCase();
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: ARGB_WHITE } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_BLUE } };
    cell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
    for (var c = 1; c <= 4; c++) {
      sheet.getCell(rowNum, c).border = {
        top: { style: 'thin', color: { argb: ARGB_BLUE } },
        bottom: { style: 'medium', color: { argb: ARGB_GREEN } },
        left: c === 1 ? { style: 'thick', color: { argb: ARGB_GREEN } } : undefined,
        right: c === 4 ? { style: 'thin', color: { argb: ARGB_BLUE } } : undefined
      };
    }
    sheet.getRow(rowNum).height = 24;
    return rowNum + 1;
  }

  function buildEntrySheet(workbook, entry, index, totalEntries, usedNames, logoImageId) {
    var fmt = ESDRG.format;
    var dateStr = ESDRG.storage.formatDateDDMMYYYY(entry.date) || ('Entry ' + (index + 1));
    var sheetLabel = sanitizeSheetName('Day ' + (index + 1) + ' ' + dateStr.replace(/\//g, '-'), usedNames);

    var sheet = workbook.addWorksheet(sheetLabel, {
      views: [{ showGridLines: false }],
      pageSetup: {
        paperSize: 9, // A4
        orientation: 'portrait',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 1,
        margins: { left: 0.5, right: 0.5, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 }
      }
    });

    // 4-Column Corporate Grid (mirrors website & PDF cleanly)
    sheet.columns = [
      { key: 'c1', width: 28 },
      { key: 'c2', width: 18 },
      { key: 'c3', width: 18 },
      { key: 'c4', width: 34 }
    ];

    // ------------------------------------------------------------------
    // LETTERHEAD (Rows 1 - 4)
    // ------------------------------------------------------------------
    sheet.mergeCells('A1:B3');
    if (logoImageId !== null) {
      var logo = ESDRG.COMPANY_LOGO;
      var ratio = (logo && logo.width && logo.height) ? (logo.width / logo.height) : 2.34;
      var logoH = 52;
      var logoW = Math.round(logoH * ratio);
      sheet.addImage(logoImageId, {
        tl: { col: 0.08, row: 0.15 },
        ext: { width: logoW, height: logoH }
      });
    }

    sheet.mergeCells('C1:D1');
    var titleCell = sheet.getCell('C1');
    titleCell.value = 'SITE DAILY REPORT';
    titleCell.font = { name: 'Arial', size: 16, bold: true, color: { argb: ARGB_BLUE } };
    titleCell.alignment = { horizontal: 'right', vertical: 'bottom' };

    sheet.mergeCells('C2:D2');
    var subCell = sheet.getCell('C2');
    subCell.value = fmt.formatReportSubtitle(entry);
    subCell.font = { name: 'Arial', size: 10, bold: true, color: { argb: ARGB_MUTED } };
    subCell.alignment = { horizontal: 'right', vertical: 'middle' };

    sheet.mergeCells('C3:D3');
    var metaCell = sheet.getCell('C3');
    metaCell.value = 'Date: ' + dateStr + '   |   Day ' + (index + 1) + ' of ' + totalEntries;
    metaCell.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: ARGB_GREEN_DARK } };
    metaCell.alignment = { horizontal: 'right', vertical: 'top' };

    sheet.getRow(1).height = 24;
    sheet.getRow(2).height = 17;
    sheet.getRow(3).height = 18;

    // Dual-Tone Brand Divider Bar (Row 4)
    sheet.mergeCells('A4:C4');
    sheet.getCell('A4').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_BLUE } };
    sheet.getCell('D4').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_GREEN } };
    sheet.getRow(4).height = 5;
    sheet.getRow(5).height = 8; // Spacer

    var r = 6;

    // ------------------------------------------------------------------
    // SECTION 1: BASIC INFO
    // ------------------------------------------------------------------
    r = addSectionBar(sheet, r, '1. Basic Info');

    var metaRows = [
      ['Report Date', dateStr, 'Outage / PTW Mode', fmt.formatOutageMode(entry)],
      ['Project / Feeder / Substation', (entry.projectFeeder || '').trim() || '-', 'PTW / Outage Reference', fmt.formatPtwReferenceOnly(entry)]
    ];

    metaRows.forEach(function (pair) {
      var row = sheet.getRow(r);
      row.getCell(1).value = pair[0];
      row.getCell(1).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: ARGB_BLUE } };
      row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_SOFT_GRAY } };
      row.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

      row.getCell(2).value = pair[1];
      row.getCell(2).font = { name: 'Arial', size: 9.5, color: { argb: ARGB_TEXT } };
      row.getCell(2).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

      row.getCell(3).value = pair[2];
      row.getCell(3).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: ARGB_BLUE } };
      row.getCell(3).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_SOFT_GRAY } };
      row.getCell(3).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

      row.getCell(4).value = pair[3];
      row.getCell(4).font = { name: 'Arial', size: 9.5, bold: pair[2] === 'Outage / PTW Mode', color: { argb: ARGB_TEXT } };
      row.getCell(4).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

      row.height = Math.max(22, estimateWrappedLines(pair[1], 18) * 14 + 8);
      applyBorders(sheet, r, r, 1, 4);
      r++;
    });

    // Main Activities row (spans B:D)
    var actText = (entry.activities && entry.activities.length > 0) ? entry.activities.join(', ') : '-';
    sheet.mergeCells(r, 2, r, 4);
    var actRow = sheet.getRow(r);
    actRow.getCell(1).value = 'Main Activities';
    actRow.getCell(1).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: ARGB_BLUE } };
    actRow.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_SOFT_GRAY } };
    actRow.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

    actRow.getCell(2).value = actText;
    actRow.getCell(2).font = { name: 'Arial', size: 9.5, color: { argb: ARGB_TEXT } };
    actRow.getCell(2).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
    actRow.height = Math.max(22, estimateWrappedLines(actText, 64) * 14 + 8);
    applyBorders(sheet, r, r, 1, 4);
    r += 2; // +1 blank spacer row
    sheet.getRow(r - 1).height = 8;

    // ------------------------------------------------------------------
    // SECTION 2: SITE STAFF & LABOUR RECORD
    // ------------------------------------------------------------------
    r = addSectionBar(sheet, r, '2. Site Staff & Labour Record');

    var mHeaders = ['Role / Manpower', 'Count', 'Unit', 'Group / Details'];
    var mhRow = sheet.getRow(r);
    mHeaders.forEach(function (h, i) {
      var c = mhRow.getCell(i + 1);
      c.value = h;
      c.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: ARGB_BLUE } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_SOFT_BLUE } };
      c.alignment = { horizontal: (i === 1 || i === 2) ? 'center' : 'left', vertical: 'middle' };
    });
    mhRow.height = 22;
    applyBorders(sheet, r, r, 1, 4);
    r++;

    var manpowerRows = fmt.getManpowerRows(entry);
    manpowerRows.forEach(function (mr, mIdx) {
      var row = sheet.getRow(r);
      var fill = mr.isTotal
        ? { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_SOFT_BLUE } }
        : ((mIdx % 2 === 1) ? { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_STRIPE } } : null);

      row.getCell(1).value = mr.item;
      row.getCell(1).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: mr.isTotal ? ARGB_BLUE : ARGB_TEXT } };
      row.getCell(1).alignment = { horizontal: 'left', vertical: 'middle' };

      row.getCell(2).value = mr.qty;
      row.getCell(2).font = { name: 'Arial', size: 10.5, bold: true, color: { argb: ARGB_BLUE } };
      row.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' };

      row.getCell(3).value = mr.unit;
      row.getCell(3).font = { name: 'Arial', size: 9.5, bold: Boolean(mr.isTotal), color: { argb: mr.isTotal ? ARGB_BLUE : ARGB_MUTED } };
      row.getCell(3).alignment = { horizontal: 'center', vertical: 'middle' };

      row.getCell(4).value = mr.spec;
      row.getCell(4).font = { name: 'Arial', size: 9.5, bold: Boolean(mr.isTotal), color: { argb: mr.isTotal ? ARGB_BLUE : ARGB_TEXT } };
      row.getCell(4).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

      if (fill) {
        for (var col = 1; col <= 4; col++) row.getCell(col).fill = fill;
      }
      row.height = Math.max(21, estimateWrappedLines(mr.spec, 32) * 14 + 7);
      applyBorders(sheet, r, r, 1, 4);
      r++;
    });

    r++;
    sheet.getRow(r - 1).height = 8;

    // ------------------------------------------------------------------
    // SECTION 3: WORKS DONE
    // ------------------------------------------------------------------
    r = addSectionBar(sheet, r, '3. Works Done');

    var qHeaders = ['Work Scope / Item', 'Quantity', 'Unit', 'Specification / Status'];
    var qhRow = sheet.getRow(r);
    qHeaders.forEach(function (h, i) {
      var c = qhRow.getCell(i + 1);
      c.value = h;
      c.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: ARGB_BLUE } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_SOFT_BLUE } };
      c.alignment = { horizontal: (i === 1 || i === 2) ? 'center' : 'left', vertical: 'middle' };
    });
    qhRow.height = 22;
    applyBorders(sheet, r, r, 1, 4);
    r++;

    var qtyRows = fmt.getQuantityRows(entry);
    qtyRows.forEach(function (qr, qIdx) {
      var row = sheet.getRow(r);
      var fill = (qIdx % 2 === 1) ? { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_STRIPE } } : null;

      row.getCell(1).value = qr.item;
      row.getCell(1).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: ARGB_TEXT } };
      row.getCell(1).alignment = { horizontal: 'left', vertical: 'middle' };

      row.getCell(2).value = qr.qty;
      row.getCell(2).font = { name: 'Arial', size: 10.5, bold: true, color: { argb: ARGB_BLUE } };
      row.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' };

      row.getCell(3).value = qr.unit;
      row.getCell(3).font = { name: 'Arial', size: 9.5, color: { argb: ARGB_MUTED } };
      row.getCell(3).alignment = { horizontal: 'center', vertical: 'middle' };

      row.getCell(4).value = qr.spec;
      row.getCell(4).font = { name: 'Arial', size: 9.5, color: { argb: ARGB_TEXT } };
      row.getCell(4).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

      if (fill) {
        for (var col = 1; col <= 4; col++) row.getCell(col).fill = fill;
      }
      row.height = Math.max(21, estimateWrappedLines(qr.spec, 32) * 14 + 7);
      applyBorders(sheet, r, r, 1, 4);
      r++;
    });

    r++;
    sheet.getRow(r - 1).height = 8;

    // ------------------------------------------------------------------
    // SECTION 4: DESCRIPTION & TESTING DETAILS
    // ------------------------------------------------------------------
    r = addSectionBar(sheet, r, '4. Description & Testing Details');

    var narrativeRows = [
      { label: 'Objective / Goal / Purpose', text: (entry.objective || '').trim() || '-', minH: 42 },
      { label: 'Site Findings / Work Details /\nTest Results', text: (entry.findings || '').trim() || '-', minH: 64 },
      {
        label: 'Completed Electrical Tests',
        text: (entry.completedTests && entry.completedTests.length > 0)
          ? entry.completedTests.map(function (t) { return '[X] ' + t; }).join('    ')
          : 'None recorded',
        minH: 24,
        highlightGreen: entry.completedTests && entry.completedTests.length > 0
      }
    ];

    narrativeRows.forEach(function (nr) {
      sheet.mergeCells(r, 2, r, 4);
      var row = sheet.getRow(r);
      row.getCell(1).value = nr.label;
      row.getCell(1).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: ARGB_BLUE } };
      row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_SOFT_GRAY } };
      row.getCell(1).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };

      row.getCell(2).value = nr.text;
      row.getCell(2).font = {
        name: 'Arial',
        size: 9.5,
        bold: Boolean(nr.highlightGreen),
        color: { argb: nr.highlightGreen ? ARGB_GREEN_DARK : ARGB_TEXT }
      };
      if (nr.highlightGreen) {
        row.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_SOFT_GREEN } };
      }
      row.getCell(2).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };

      var lines = estimateWrappedLines(nr.text, 66);
      row.height = Math.max(nr.minH, lines * 14.5 + 12);
      applyBorders(sheet, r, r, 1, 4);
      r++;
    });

    r++;
    sheet.getRow(r - 1).height = 8;

    // ------------------------------------------------------------------
    // SECTION 5: WEATHER, DELAYS & SITE REMARKS
    // ------------------------------------------------------------------
    r = addSectionBar(sheet, r, '5. Weather, Delays & Site Remarks');

    var weatherRows = [
      {
        label: 'Weather / Site Status',
        text: (entry.weatherStatus && entry.weatherStatus.length > 0)
          ? entry.weatherStatus.join(', ')
          : 'Normal / Not Specified',
        minH: 24
      },
      {
        label: 'Additional Remarks',
        text: (entry.othersRemarks || '').trim() || '-',
        minH: 36
      }
    ];

    weatherRows.forEach(function (wr) {
      sheet.mergeCells(r, 2, r, 4);
      var row = sheet.getRow(r);
      row.getCell(1).value = wr.label;
      row.getCell(1).font = { name: 'Arial', size: 9.5, bold: true, color: { argb: ARGB_BLUE } };
      row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_SOFT_GRAY } };
      row.getCell(1).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };

      row.getCell(2).value = wr.text;
      row.getCell(2).font = { name: 'Arial', size: 9.5, color: { argb: ARGB_TEXT } };
      row.getCell(2).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };

      row.height = Math.max(wr.minH, estimateWrappedLines(wr.text, 66) * 14.5 + 10);
      applyBorders(sheet, r, r, 1, 4);
      r++;
    });

    r++;
    sheet.getRow(r - 1).height = 8;

    // ------------------------------------------------------------------
    // SECTION 6: SIGNATURE (50% / 50% Split)
    // ------------------------------------------------------------------
    r = addSectionBar(sheet, r, '6. Signature');

    var signRowIdx = r;
    sheet.mergeCells(signRowIdx, 1, signRowIdx, 2);
    sheet.mergeCells(signRowIdx, 3, signRowIdx, 4);

    var baseFont = { name: 'Arial', size: 9.5, color: { argb: ARGB_TEXT } };
    var labelFont = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF334155' } };
    var roleFont = { name: 'Arial', size: 9.5, bold: true, color: { argb: ARGB_BLUE } };

    var prepCell = sheet.getCell(signRowIdx, 1);
    prepCell.value = {
      richText: [
        { font: roleFont, text: 'PREPARED BY (FIELD TECHNICIAN)\n\n\n\n\n' },
        { font: labelFont, text: 'Name : ' },
        { font: baseFont, text: (entry.preparedByName || '') + '\n' },
        { font: labelFont, text: 'Designation : ' },
        { font: baseFont, text: (entry.preparedByDesignation || '') + '\n' },
        { font: labelFont, text: 'Date : ' },
        { font: baseFont, text: (entry.preparedByDate || '') }
      ]
    };
    prepCell.alignment = { horizontal: 'left', vertical: 'top', wrapText: true };

    var verCell = sheet.getCell(signRowIdx, 3);
    verCell.value = {
      richText: [
        { font: roleFont, text: 'VERIFIED BY (PROJECT ENGINEER)\n\n\n\n\n' },
        { font: labelFont, text: 'Name : ' },
        { font: baseFont, text: (entry.verifiedByName || '') + '\n' },
        { font: labelFont, text: 'Designation : ' },
        { font: baseFont, text: (entry.verifiedByDesignation || '') + '\n' },
        { font: labelFont, text: 'Date : ' },
        { font: baseFont, text: (entry.verifiedByDate || '') }
      ]
    };
    verCell.alignment = { horizontal: 'left', vertical: 'top', wrapText: true };

    sheet.getRow(signRowIdx).height = 132;
    applyBorders(sheet, signRowIdx, signRowIdx, 1, 4);

    if (entry.signatureDataUrl && entry.signatureDataUrl.indexOf('data:image/png;base64,') === 0) {
      try {
        var sigImgId = workbook.addImage({
          base64: entry.signatureDataUrl,
          extension: 'png'
        });
        sheet.addImage(sigImgId, {
          tl: { col: 0.12, row: (signRowIdx - 1) + 0.16 },
          ext: { width: 150, height: 50 }
        });
      } catch (err) {
        // ignore
      }
    }
  }

  function buildTotalsSheet(workbook, entries, logoImageId) {
    var fmt = ESDRG.format;
    var totals = fmt.computeTotals(entries);

    var sheet = workbook.addWorksheet('Total Quantities', {
      views: [{ showGridLines: false }],
      pageSetup: {
        paperSize: 9,
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 1
      }
    });

    sheet.columns = [
      { key: 'day', width: 9 },
      { key: 'date', width: 14 },
      { key: 'feeder', width: 25 },
      { key: 'poles', width: 14 },
      { key: 'poleSize', width: 10 },
      { key: 'abcSpans', width: 13 },
      { key: 'abcMeters', width: 13 },
      { key: 'aacSpans', width: 14 },
      { key: 'aacMeters', width: 14 },
      { key: 'stj', width: 13 },
      { key: 'tj', width: 13 },
      { key: 'tx', width: 13 },
      { key: 'rmu', width: 12 },
      { key: 'earthing', width: 14 }
    ];

    // Letterhead with Company Logo
    sheet.mergeCells('A1:C2');
    if (logoImageId !== null) {
      var logo = ESDRG.COMPANY_LOGO;
      var ratio = (logo && logo.width && logo.height) ? (logo.width / logo.height) : 2.34;
      var lh = 44;
      sheet.addImage(logoImageId, {
        tl: { col: 0.08, row: 0.12 },
        ext: { width: Math.round(lh * ratio), height: lh }
      });
    }

    sheet.mergeCells('D1:N1');
    var titleCell = sheet.getCell('D1');
    titleCell.value = 'SITE DAILY REPORT — TOTAL QUANTITIES SUMMARY';
    titleCell.font = { name: 'Arial', size: 15, bold: true, color: { argb: ARGB_BLUE } };
    titleCell.alignment = { horizontal: 'right', vertical: 'bottom' };

    sheet.mergeCells('D2:N2');
    var subCell = sheet.getCell('D2');
    subCell.value = 'Cumulative Construction Progress Across ' + entries.length + (entries.length === 1 ? ' Day' : ' Days');
    subCell.font = { name: 'Arial', size: 9.5, color: { argb: ARGB_MUTED } };
    subCell.alignment = { horizontal: 'right', vertical: 'top' };

    sheet.getRow(1).height = 26;
    sheet.getRow(2).height = 20;

    // Dual-Tone Brand Divider Bar (Row 3)
    sheet.mergeCells('A3:J3');
    sheet.getCell('A3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_BLUE } };
    sheet.mergeCells('K3:N3');
    sheet.getCell('K3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_GREEN } };
    sheet.getRow(3).height = 5;
    sheet.getRow(4).height = 8;

    // Table Headers (Row 5)
    var headers = [
      'Day',
      'Date',
      'Project / Feeder / Substation',
      'Poles Installed (nos.)',
      'Pole Size',
      'ABC Strung (spans)',
      'ABC Strung (meters)',
      'AAC Dismantled (spans)',
      'AAC Dismantled (meters)',
      'Cable Jointing STJ (nos.)',
      'Cable Jointing TJ (nos.)',
      'Transformer (units)',
      'RMU (units)',
      'Earthing Rod (nos.)'
    ];
    var headerRow = sheet.getRow(5);
    headers.forEach(function (h, i) {
      var cell = headerRow.getCell(i + 1);
      cell.value = h;
      cell.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: ARGB_WHITE } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_BLUE } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = CELL_BORDER;
    });
    headerRow.height = 30;

    // Daily Data Rows (starting Row 6)
    var startDataRow = 6;
    entries.forEach(function (e, idx) {
      var rNum = startDataRow + idx;
      var row = sheet.getRow(rNum);
      var values = [
        'Day ' + (idx + 1),
        ESDRG.storage.formatDateDDMMYYYY(e.date) || '-',
        (e.projectFeeder || '').trim() || '-',
        Number(e.polesInstalled) || 0,
        e.poleSize || 'N/A',
        e.abcUnit === 'spans' ? (Number(e.abcStrung) || 0) : 0,
        e.abcUnit === 'meters' ? (Number(e.abcStrung) || 0) : 0,
        e.aacUnit === 'spans' ? (Number(e.aacDismantled) || 0) : 0,
        e.aacUnit === 'meters' ? (Number(e.aacDismantled) || 0) : 0,
        Number(e.stjCount) || 0,
        Number(e.tjCount) || 0,
        Number(e.transformerCount) || 0,
        Number(e.rmuCount) || 0,
        Number(e.earthingRodCount) || 0
      ];

      values.forEach(function (val, cIdx) {
        var c = row.getCell(cIdx + 1);
        c.value = val;
        c.font = { name: 'Arial', size: 9.5, color: { argb: ARGB_TEXT } };
        c.alignment = {
          horizontal: cIdx === 2 ? 'left' : 'center',
          vertical: 'middle',
          wrapText: true
        };
        if (idx % 2 === 1) {
          c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_STRIPE } };
        }
        c.border = CELL_BORDER;
      });
      row.height = 22;
    });

    var endDataRow = startDataRow + entries.length - 1;
    var totalRowNum = endDataRow + 1;
    var totalRow = sheet.getRow(totalRowNum);

    sheet.mergeCells('A' + totalRowNum + ':C' + totalRowNum);
    totalRow.getCell(1).value = 'TOTAL ACROSS ALL ENTRIES (' + entries.length + (entries.length === 1 ? ' DAY)' : ' DAYS)');
    totalRow.getCell(1).alignment = { horizontal: 'right', vertical: 'middle' };

    totalRow.getCell(4).value = { formula: 'SUM(D' + startDataRow + ':D' + endDataRow + ')', result: totals.polesInstalled };
    totalRow.getCell(5).value = '-';
    totalRow.getCell(6).value = { formula: 'SUM(F' + startDataRow + ':F' + endDataRow + ')', result: totals.abcSpans };
    totalRow.getCell(7).value = { formula: 'SUM(G' + startDataRow + ':G' + endDataRow + ')', result: totals.abcMeters };
    totalRow.getCell(8).value = { formula: 'SUM(H' + startDataRow + ':H' + endDataRow + ')', result: totals.aacSpans };
    totalRow.getCell(9).value = { formula: 'SUM(I' + startDataRow + ':I' + endDataRow + ')', result: totals.aacMeters };
    totalRow.getCell(10).value = { formula: 'SUM(J' + startDataRow + ':J' + endDataRow + ')', result: totals.stjCount };
    totalRow.getCell(11).value = { formula: 'SUM(K' + startDataRow + ':K' + endDataRow + ')', result: totals.tjCount };
    totalRow.getCell(12).value = { formula: 'SUM(L' + startDataRow + ':L' + endDataRow + ')', result: totals.transformers };
    totalRow.getCell(13).value = { formula: 'SUM(M' + startDataRow + ':M' + endDataRow + ')', result: totals.rmus };
    totalRow.getCell(14).value = { formula: 'SUM(N' + startDataRow + ':N' + endDataRow + ')', result: totals.earthingRods };

    for (var col = 1; col <= 14; col++) {
      var tc = totalRow.getCell(col);
      tc.font = { name: 'Arial', size: 10, bold: true, color: { argb: ARGB_BLUE } };
      tc.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_SOFT_BLUE } };
      if (col >= 4) {
        tc.alignment = { horizontal: 'center', vertical: 'middle' };
      }
      tc.border = CELL_BORDER;
    }
    totalRow.height = 26;

    // Cumulative KPI Summary Card
    var summaryStart = totalRowNum + 3;
    sheet.mergeCells('A' + summaryStart + ':D' + summaryStart);
    var sumHeader = sheet.getCell('A' + summaryStart);
    sumHeader.value = 'CUMULATIVE QUANTITIES OVERVIEW';
    sumHeader.font = { name: 'Arial', size: 10, bold: true, color: { argb: ARGB_WHITE } };
    sumHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_BLUE } };
    sumHeader.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
    sheet.getRow(summaryStart).height = 24;
    applyBorders(sheet, summaryStart, summaryStart, 1, 4);

    function collectJointSummaryNote(baseLabel, voltField, commentField) {
      var notes = [];
      entries.forEach(function (e) {
        var detail = fmt.formatJointDetail(e[voltField], e[commentField]);
        if (detail && notes.indexOf(detail) === -1) {
          notes.push(detail);
        }
      });
      return notes.length > 0 ? (baseLabel + ' (' + notes.join('; ') + ')') : baseLabel;
    }

    var overviewRows = [
      ['Total Poles Installed (nos.)', { formula: 'D' + totalRowNum, result: totals.polesInstalled }, 'By Size: 9m (' + totals.polesBySize['9m'] + '), 10m (' + totals.polesBySize['10m'] + '), 12m (' + totals.polesBySize['12m'] + ')'],
      ['Total ABC Strung (spans)', { formula: 'F' + totalRowNum, result: totals.abcSpans }, 'spans'],
      ['Total ABC Strung (meters)', { formula: 'G' + totalRowNum, result: totals.abcMeters }, 'meters'],
      ['Total AAC Dismantled (spans)', { formula: 'H' + totalRowNum, result: totals.aacSpans }, 'spans'],
      ['Total AAC Dismantled (meters)', { formula: 'I' + totalRowNum, result: totals.aacMeters }, 'meters'],
      ['Total Cable Jointing — STJ (nos.)', { formula: 'J' + totalRowNum, result: totals.stjCount }, collectJointSummaryNote('Straight-Through Joint', 'stjVoltages', 'stjComment')],
      ['Total Cable Jointing — TJ (nos.)', { formula: 'K' + totalRowNum, result: totals.tjCount }, collectJointSummaryNote('Termination Joint', 'tjVoltages', 'tjComment')],
      ['Total Transformers (units)', { formula: 'L' + totalRowNum, result: totals.transformers }, 'units'],
      ['Total RMUs (units)', { formula: 'M' + totalRowNum, result: totals.rmus }, 'units'],
      ['Total Earthing Rods (nos.)', { formula: 'N' + totalRowNum, result: totals.earthingRods }, 'nos.']
    ];

    overviewRows.forEach(function (item, idx) {
      var r = summaryStart + 1 + idx;
      sheet.mergeCells('A' + r + ':B' + r);
      var cLabel = sheet.getCell('A' + r);
      cLabel.value = item[0];
      cLabel.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: ARGB_TEXT } };
      cLabel.alignment = { horizontal: 'left', vertical: 'middle' };

      var cVal = sheet.getCell('C' + r);
      cVal.value = item[1];
      cVal.font = { name: 'Arial', size: 10, bold: true, color: { argb: ARGB_BLUE } };
      cVal.alignment = { horizontal: 'center', vertical: 'middle' };

      var cNote = sheet.getCell('D' + r);
      cNote.value = item[2];
      cNote.font = { name: 'Arial', size: 9.5, color: { argb: ARGB_MUTED } };
      cNote.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

      if (idx % 2 === 1) {
        for (var sc = 1; sc <= 4; sc++) {
          sheet.getCell(r, sc).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB_STRIPE } };
        }
      }
      sheet.getRow(r).height = 22;
      applyBorders(sheet, r, r, 1, 4);
    });
  }

  function downloadExcel(entries) {
    var ExcelJS = ensureExcelJs();
    var workbook = new ExcelJS.Workbook();
    workbook.created = new Date();
    workbook.modified = new Date();

    var logoImageId = null;
    if (ESDRG.COMPANY_LOGO && ESDRG.COMPANY_LOGO.dataUrl) {
      try {
        logoImageId = workbook.addImage({
          base64: ESDRG.COMPANY_LOGO.dataUrl,
          extension: 'png'
        });
      } catch (err) {
        logoImageId = null;
      }
    }

    var usedNames = { 'total quantities': true };
    entries.forEach(function (entry, idx) {
      buildEntrySheet(workbook, entry, idx, entries.length, usedNames, logoImageId);
    });
    buildTotalsSheet(workbook, entries, logoImageId);

    var filename = ESDRG.format.buildReportFilename(entries, 'xlsx');

    return workbook.xlsx.writeBuffer().then(function (buffer) {
      var blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1500);
      return filename;
    });
  }

  ESDRG.excel = {
    downloadExcel: downloadExcel
  };
})(window);

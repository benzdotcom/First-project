(function (global) {
  'use strict';

  var ESDRG = (global.ESDRG = global.ESDRG || {});

  // Sabah Electricity Corporate Brand Palette (RGB)
  var COLOR_BLUE = [11, 74, 139];       // #0B4A8B
  var COLOR_GREEN = [46, 173, 97];      // #2EAD61
  var COLOR_GREEN_DARK = [22, 101, 52]; // #166534
  var COLOR_SOFT_BLUE = [235, 243, 252];// #EBF3FC
  var COLOR_SOFT_GREEN = [232, 248, 238];// #E8F8EE
  var COLOR_SOFT_GRAY = [241, 245, 249];// #F1F5F9
  var COLOR_STRIPE = [248, 250, 252];   // #F8FAFC
  var COLOR_BORDER = [203, 213, 225];   // #CBD5E1
  var COLOR_TEXT = [15, 23, 42];        // #0F172A
  var COLOR_MUTED = [100, 116, 139];    // #64748B

  var MARGIN = 15;
  var PAGE_W = 210;
  var PAGE_H = 297;
  var CONTENT_W = PAGE_W - MARGIN * 2;  // 180mm
  var FOOTER_RESERVE = 12;

  function ensureJsPdf() {
    var jsPDFCtor = (global.jspdf && global.jspdf.jsPDF) || global.jsPDF;
    if (!jsPDFCtor) {
      throw new Error('PDF library (jsPDF) is not loaded yet. Please reload and try again.');
    }
    return jsPDFCtor;
  }

  function ensureSpace(doc, y, neededH) {
    if (y + neededH > PAGE_H - MARGIN - FOOTER_RESERVE) {
      doc.addPage();
      return MARGIN;
    }
    return y;
  }

  function drawSectionHeader(doc, y, title) {
    var barH = 6.8;
    y = ensureSpace(doc, y, barH + 14);

    // Royal blue bar
    doc.setFillColor(COLOR_BLUE[0], COLOR_BLUE[1], COLOR_BLUE[2]);
    doc.rect(MARGIN, y, CONTENT_W, barH, 'F');

    // Vibrant green left accent stripe
    doc.setFillColor(COLOR_GREEN[0], COLOR_GREEN[1], COLOR_GREEN[2]);
    doc.rect(MARGIN, y, 2.6, barH, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(255, 255, 255);
    doc.text(title.toUpperCase(), MARGIN + 5.2, y + 4.7);

    return y + barH;
  }

  function drawLetterhead(doc, entry, entryIdx, totalEntries) {
    var y = MARGIN;
    var dateStr = ESDRG.storage.formatDateDDMMYYYY(entry.date) || '-';
    var logo = ESDRG.COMPANY_LOGO;

    // Left: Company Logo (preserving exact aspect ratio)
    if (logo && logo.dataUrl) {
      try {
        var maxLogoW = 48;
        var maxLogoH = 19;
        var aspect = (logo.width && logo.height) ? (logo.width / logo.height) : 2.34;
        var logoW = maxLogoW;
        var logoH = logoW / aspect;
        if (logoH > maxLogoH) {
          logoH = maxLogoH;
          logoW = logoH * aspect;
        }
        doc.addImage(logo.dataUrl, 'PNG', MARGIN, y, logoW, logoH, undefined, 'MEDIUM');
      } catch (err) {
        // ignore logo errors gracefully
      }
    }

    // Right: Corporate Document Title & Meta Pill
    var rightX = PAGE_W - MARGIN;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(COLOR_BLUE[0], COLOR_BLUE[1], COLOR_BLUE[2]);
    doc.text('SITE DAILY REPORT', rightX, y + 6.2, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(COLOR_MUTED[0], COLOR_MUTED[1], COLOR_MUTED[2]);
    doc.text(ESDRG.format.formatReportSubtitle(entry), rightX, y + 11.2, { align: 'right' });

    // Date & Day Badge
    var badgeText = 'Date: ' + dateStr + '   |   Day ' + (entryIdx + 1) + ' of ' + totalEntries;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    var tw = doc.getTextWidth(badgeText);
    var pillW = tw + 6;
    var pillH = 5.4;
    var pillX = rightX - pillW;
    var pillY = y + 13.4;

    doc.setFillColor(COLOR_SOFT_BLUE[0], COLOR_SOFT_BLUE[1], COLOR_SOFT_BLUE[2]);
    doc.setDrawColor(191, 219, 254);
    doc.setLineWidth(0.25);
    doc.roundedRect(pillX, pillY, pillW, pillH, 1.2, 1.2, 'FD');

    doc.setTextColor(COLOR_BLUE[0], COLOR_BLUE[1], COLOR_BLUE[2]);
    doc.text(badgeText, pillX + pillW / 2, pillY + 3.8, { align: 'center' });

    // Dual-Tone Brand Divider Bar (Blue 70% + Green 30%)
    var barY = y + 21.5;
    doc.setFillColor(COLOR_BLUE[0], COLOR_BLUE[1], COLOR_BLUE[2]);
    doc.rect(MARGIN, barY, CONTENT_W * 0.7, 1.4, 'F');
    doc.setFillColor(COLOR_GREEN[0], COLOR_GREEN[1], COLOR_GREEN[2]);
    doc.rect(MARGIN + CONTENT_W * 0.7, barY, CONTENT_W * 0.3, 1.4, 'F');

    return barY + 5;
  }

  function drawBasicSiteInfo(doc, entry, y) {
    var fmt = ESDRG.format;
    var dateStr = ESDRG.storage.formatDateDDMMYYYY(entry.date) || '-';
    var activitiesText = (entry.activities && entry.activities.length > 0)
      ? entry.activities.join(', ')
      : '-';

    y = drawSectionHeader(doc, y, '1. Basic Info');

    doc.autoTable({
      startY: y,
      margin: { left: MARGIN, right: MARGIN, top: MARGIN, bottom: MARGIN + FOOTER_RESERVE },
      tableWidth: CONTENT_W,
      theme: 'grid',
      pageBreak: 'avoid',
      styles: {
        font: 'helvetica',
        fontSize: 8.8,
        textColor: COLOR_TEXT,
        lineColor: COLOR_BORDER,
        lineWidth: 0.25,
        cellPadding: { top: 2.3, bottom: 2.3, left: 2.8, right: 2.8 },
        valign: 'middle'
      },
      columnStyles: {
        0: { cellWidth: 36, fillColor: COLOR_SOFT_GRAY, fontStyle: 'bold', textColor: COLOR_BLUE },
        1: { cellWidth: 54 },
        2: { cellWidth: 36, fillColor: COLOR_SOFT_GRAY, fontStyle: 'bold', textColor: COLOR_BLUE },
        3: { cellWidth: 54 }
      },
      body: [
        [
          'Report Date',
          dateStr,
          'Outage / PTW Mode',
          {
            content: fmt.formatOutageMode(entry),
            styles: {
              fontStyle: 'bold',
              textColor: entry.ptwMode === 'shutdown' ? [180, 83, 9] : COLOR_GREEN_DARK
            }
          }
        ],
        [
          'Project / Feeder',
          (entry.projectFeeder || '').trim() || '-',
          'PTW / Outage Ref.',
          fmt.formatPtwReferenceOnly(entry)
        ],
        [
          'Main Activities',
          { content: activitiesText, colSpan: 3 }
        ]
      ]
    });

    return doc.lastAutoTable.finalY + 4.5;
  }

  function drawManpower(doc, entry, y) {
    var rows = ESDRG.format.getManpowerRows(entry);
    y = drawSectionHeader(doc, y, '2. Site Staff & Labour Record');

    doc.autoTable({
      startY: y,
      margin: { left: MARGIN, right: MARGIN, top: MARGIN, bottom: MARGIN + FOOTER_RESERVE },
      tableWidth: CONTENT_W,
      theme: 'grid',
      pageBreak: 'avoid',
      styles: {
        font: 'helvetica',
        fontSize: 8.8,
        textColor: COLOR_TEXT,
        lineColor: COLOR_BORDER,
        lineWidth: 0.25,
        cellPadding: { top: 2.2, bottom: 2.2, left: 2.8, right: 2.8 },
        valign: 'middle'
      },
      headStyles: {
        fillColor: COLOR_SOFT_BLUE,
        textColor: COLOR_BLUE,
        fontStyle: 'bold',
        fontSize: 8.5,
        lineColor: COLOR_BORDER,
        lineWidth: 0.25
      },
      alternateRowStyles: {
        fillColor: COLOR_STRIPE
      },
      columnStyles: {
        0: { cellWidth: 58, fontStyle: 'bold' },
        1: { cellWidth: 24, halign: 'center', fontStyle: 'bold', textColor: COLOR_BLUE, fontSize: 9.5 },
        2: { cellWidth: 26, halign: 'center', textColor: COLOR_MUTED },
        3: { cellWidth: 72 }
      },
      head: [['Role / Manpower', 'Count', 'Unit', 'Group / Details']],
      body: rows.map(function (r) {
        if (r.isTotal) {
          var totStyle = { fillColor: COLOR_SOFT_BLUE, textColor: COLOR_BLUE, fontStyle: 'bold' };
          return [
            { content: r.item, styles: totStyle },
            { content: r.qtyText, styles: totStyle },
            { content: r.unit, styles: totStyle },
            { content: r.spec, styles: totStyle }
          ];
        }
        return [r.item, r.qtyText, r.unit, r.spec];
      })
    });

    return doc.lastAutoTable.finalY + 4.5;
  }

  function drawWorkQuantities(doc, entry, y) {
    var rows = ESDRG.format.getQuantityRows(entry);
    y = drawSectionHeader(doc, y, '3. Works Done');

    doc.autoTable({
      startY: y,
      margin: { left: MARGIN, right: MARGIN, top: MARGIN, bottom: MARGIN + FOOTER_RESERVE },
      tableWidth: CONTENT_W,
      theme: 'grid',
      pageBreak: 'avoid',
      styles: {
        font: 'helvetica',
        fontSize: 8.8,
        textColor: COLOR_TEXT,
        lineColor: COLOR_BORDER,
        lineWidth: 0.25,
        cellPadding: { top: 2.2, bottom: 2.2, left: 2.8, right: 2.8 },
        valign: 'middle'
      },
      headStyles: {
        fillColor: COLOR_SOFT_BLUE,
        textColor: COLOR_BLUE,
        fontStyle: 'bold',
        fontSize: 8.5,
        lineColor: COLOR_BORDER,
        lineWidth: 0.25
      },
      alternateRowStyles: {
        fillColor: COLOR_STRIPE
      },
      columnStyles: {
        0: { cellWidth: 58, fontStyle: 'bold' },
        1: { cellWidth: 24, halign: 'center', fontStyle: 'bold', textColor: COLOR_BLUE, fontSize: 9.5 },
        2: { cellWidth: 26, halign: 'center', textColor: COLOR_MUTED },
        3: { cellWidth: 72 }
      },
      head: [['Work Scope / Item', 'Quantity', 'Unit', 'Specification / Status']],
      body: rows.map(function (r) {
        return [r.item, r.qtyText, r.unit, r.spec];
      })
    });

    return doc.lastAutoTable.finalY + 4.5;
  }

  function drawNarrativeAndTesting(doc, entry, y) {
    var objectiveText = (entry.objective || '').trim() || '-';
    var findingsText = (entry.findings || '').trim() || '-';
    var testsText = (entry.completedTests && entry.completedTests.length > 0)
      ? entry.completedTests.map(function (t) { return '[X] ' + t; }).join('    ')
      : 'None recorded';

    y = drawSectionHeader(doc, y, '4. Description & Testing Details');

    doc.autoTable({
      startY: y,
      margin: { left: MARGIN, right: MARGIN, top: MARGIN, bottom: MARGIN + FOOTER_RESERVE },
      tableWidth: CONTENT_W,
      theme: 'grid',
      rowPageBreak: 'avoid',
      styles: {
        font: 'helvetica',
        fontSize: 8.8,
        textColor: COLOR_TEXT,
        lineColor: COLOR_BORDER,
        lineWidth: 0.25,
        cellPadding: { top: 2.5, bottom: 2.5, left: 3, right: 3 },
        valign: 'top'
      },
      columnStyles: {
        0: { cellWidth: 42, fillColor: COLOR_SOFT_GRAY, fontStyle: 'bold', textColor: COLOR_BLUE },
        1: { cellWidth: 138 }
      },
      body: [
        ['Objective / Goal /\nPurpose', objectiveText],
        ['Site Findings / Work\nDetails / Test Results', findingsText],
        [
          'Completed Electrical\nTests',
          {
            content: testsText,
            styles: {
              fontStyle: (entry.completedTests && entry.completedTests.length > 0) ? 'bold' : 'italic',
              textColor: (entry.completedTests && entry.completedTests.length > 0) ? COLOR_GREEN_DARK : COLOR_MUTED,
              fillColor: (entry.completedTests && entry.completedTests.length > 0) ? COLOR_SOFT_GREEN : [255, 255, 255]
            }
          }
        ]
      ]
    });

    return doc.lastAutoTable.finalY + 4.5;
  }

  function drawWeatherAndRemarks(doc, entry, y) {
    var weatherText = (entry.weatherStatus && entry.weatherStatus.length > 0)
      ? entry.weatherStatus.join(', ')
      : 'Normal / Not Specified';
    var remarksText = (entry.othersRemarks || '').trim() || '-';

    y = drawSectionHeader(doc, y, '5. Weather, Delays & Site Remarks');

    doc.autoTable({
      startY: y,
      margin: { left: MARGIN, right: MARGIN, top: MARGIN, bottom: MARGIN + FOOTER_RESERVE },
      tableWidth: CONTENT_W,
      theme: 'grid',
      pageBreak: 'avoid',
      styles: {
        font: 'helvetica',
        fontSize: 8.8,
        textColor: COLOR_TEXT,
        lineColor: COLOR_BORDER,
        lineWidth: 0.25,
        cellPadding: { top: 2.4, bottom: 2.4, left: 3, right: 3 },
        valign: 'top'
      },
      columnStyles: {
        0: { cellWidth: 42, fillColor: COLOR_SOFT_GRAY, fontStyle: 'bold', textColor: COLOR_BLUE },
        1: { cellWidth: 138 }
      },
      body: [
        ['Weather / Site Status', weatherText],
        ['Additional Remarks', remarksText]
      ]
    });

    return doc.lastAutoTable.finalY + 4.5;
  }

  function drawSignOff(doc, entry, y) {
    // Keep section header + entire sign-off box together on one page
    var estimatedH = 6.8 + 44;
    y = ensureSpace(doc, y, estimatedH);
    y = drawSectionHeader(doc, y, '6. Signature');

    var colW = CONTENT_W / 2; // 90mm each

    doc.autoTable({
      startY: y,
      margin: { left: MARGIN, right: MARGIN, top: MARGIN, bottom: MARGIN + FOOTER_RESERVE },
      tableWidth: CONTENT_W,
      theme: 'grid',
      pageBreak: 'avoid',
      rowPageBreak: 'avoid',
      styles: {
        font: 'helvetica',
        fontSize: 8.8,
        textColor: COLOR_TEXT,
        lineColor: COLOR_BORDER,
        lineWidth: 0.25,
        cellPadding: 0
      },
      columnStyles: {
        0: { cellWidth: colW },
        1: { cellWidth: colW }
      },
      body: [
        [
          { content: '', styles: { minCellHeight: 42 } },
          { content: '', styles: { minCellHeight: 42 } }
        ]
      ],
      didDrawCell: function (data) {
        if (data.section !== 'body') return;
        var cell = data.cell;
        var x = cell.x + 3.2;
        var topY = cell.y + 3.2;
        var availW = cell.width - 6.4;
        var isPrepared = data.column.index === 0;

        // Role Header
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.2);
        doc.setTextColor(COLOR_BLUE[0], COLOR_BLUE[1], COLOR_BLUE[2]);
        doc.text(isPrepared ? 'PREPARED BY (FIELD TECHNICIAN)' : 'VERIFIED BY (PROJECT ENGINEER)', x, topY + 2.5);

        // Signature Box Area
        var sigTop = topY + 4.5;
        var sigH = 16;
        if (isPrepared && entry.signatureDataUrl) {
          try {
            var maxSigW = Math.min(50, availW - 4);
            var maxSigH = sigH - 2;
            var drawW = maxSigW;
            var drawH = maxSigH;
            if (typeof doc.getImageProperties === 'function') {
              var props = doc.getImageProperties(entry.signatureDataUrl);
              if (props && props.width > 0 && props.height > 0) {
                var sc = Math.min(maxSigW / props.width, maxSigH / props.height);
                drawW = props.width * sc;
                drawH = props.height * sc;
              }
            }
            doc.addImage(entry.signatureDataUrl, 'PNG', x + 1, sigTop + (sigH - drawH) / 2, drawW, drawH, undefined, 'FAST');
          } catch (err) {
            // ignore signature error
          }
        }

        // Signature Baseline
        var lineY = sigTop + sigH;
        doc.setDrawColor(148, 163, 184);
        doc.setLineWidth(0.2);
        doc.line(x, lineY, x + availW, lineY);

        // Name / Designation / Date rows
        var fields = isPrepared
          ? [
              ['Name', entry.preparedByName || ''],
              ['Designation', entry.preparedByDesignation || ''],
              ['Date', entry.preparedByDate || '']
            ]
          : [
              ['Name', entry.verifiedByName || ''],
              ['Designation', entry.verifiedByDesignation || ''],
              ['Date', entry.verifiedByDate || '']
            ];

        var fy = lineY + 4.6;
        fields.forEach(function (pair) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.5);
          doc.setTextColor(51, 65, 85);
          doc.text(pair[0] + ' :', x, fy);

          doc.setFont('helvetica', 'normal');
          doc.setTextColor(COLOR_TEXT[0], COLOR_TEXT[1], COLOR_TEXT[2]);
          var clipped = doc.splitTextToSize(String(pair[1] || ''), availW - 23)[0] || '';
          doc.text(clipped, x + 22, fy);
          fy += 4.6;
        });
      }
    });

    return doc.lastAutoTable.finalY + 5;
  }

  function drawPhotoAppendix(doc, photos, y) {
    if (!photos || photos.length === 0) return y;

    var cellW = CONTENT_W / 2; // 90mm
    var imgBoxH = 42;
    var captionH = 8.5;
    var rowH = imgBoxH + captionH + 4;
    var numRows = Math.ceil(photos.length / 2);

    y = ensureSpace(doc, y, 6.8 + rowH);
    y = drawSectionHeader(doc, y, '7. Site Photo Appendix');

    for (var r = 0; r < numRows; r++) {
      if (y + rowH > PAGE_H - MARGIN - FOOTER_RESERVE) {
        doc.addPage();
        y = drawSectionHeader(doc, MARGIN, '7. Site Photo Appendix (Continued)');
      }

      for (var c = 0; c < 2; c++) {
        var idx = r * 2 + c;
        var cellX = MARGIN + c * cellW;
        doc.setDrawColor(COLOR_BORDER[0], COLOR_BORDER[1], COLOR_BORDER[2]);
        doc.setLineWidth(0.3);
        doc.rect(cellX, y, cellW, rowH, 'S');

        var photo = photos[idx];
        if (!photo || !photo.dataUrl) continue;

        // Subtle inner frame
        doc.setFillColor(248, 250, 252);
        doc.rect(cellX + 2.5, y + 2.2, cellW - 5, imgBoxH, 'F');

        var maxW = cellW - 6;
        var maxH = imgBoxH - 1;
        var origW = photo.width || 4;
        var origH = photo.height || 3;
        var scale = Math.min(maxW / origW, maxH / origH);
        var drawW = origW * scale;
        var drawH = origH * scale;
        var imgX = cellX + (cellW - drawW) / 2;
        var imgY = y + 2.7 + (maxH - drawH) / 2;

        try {
          var imgFmt = photo.dataUrl.indexOf('data:image/png') === 0 ? 'PNG' : 'JPEG';
          doc.addImage(photo.dataUrl, imgFmt, imgX, imgY, drawW, drawH, undefined, 'MEDIUM');
        } catch (err) {
          // ignore
        }

        var captionText = (photo.caption || '').trim() || ('Site Photo ' + (idx + 1));
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(51, 65, 85);
        var capLines = doc.splitTextToSize(captionText, cellW - 6).slice(0, 2);
        var capY = y + imgBoxH + 5.6;
        capLines.forEach(function (cl) {
          doc.text(cl, cellX + cellW / 2, capY, { align: 'center' });
          capY += 3.5;
        });
      }

      y += rowH;
    }

    return y;
  }

  function addPageFooters(doc, footerLabel) {
    var totalPages = doc.internal.getNumberOfPages();
    var leftFoot = 'Site Daily Report  •  ' + (footerLabel || 'Distribution Construction Progress Report');
    for (var p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      var footY = PAGE_H - 9;
      doc.setDrawColor(COLOR_BORDER[0], COLOR_BORDER[1], COLOR_BORDER[2]);
      doc.setLineWidth(0.25);
      doc.line(MARGIN, footY - 3.5, PAGE_W - MARGIN, footY - 3.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(COLOR_MUTED[0], COLOR_MUTED[1], COLOR_MUTED[2]);
      doc.text(leftFoot, MARGIN, footY);
      doc.text('Page ' + p + ' of ' + totalPages, PAGE_W - MARGIN, footY, { align: 'right' });
    }
  }

  function generatePdfDocument(entries) {
    var JsPDF = ensureJsPdf();
    var doc = new JsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true
    });

    if (typeof doc.autoTable !== 'function') {
      throw new Error('jsPDF-AutoTable plugin is not loaded. Please reload and try again.');
    }

    entries.forEach(function (entry, idx) {
      if (idx > 0) doc.addPage();
      var y = drawLetterhead(doc, entry, idx, entries.length);
      y = drawBasicSiteInfo(doc, entry, y);
      y = drawManpower(doc, entry, y);
      y = drawWorkQuantities(doc, entry, y);
      y = drawNarrativeAndTesting(doc, entry, y);
      y = drawWeatherAndRemarks(doc, entry, y);
      y = drawSignOff(doc, entry, y);
      if (entry.photos && entry.photos.length > 0) {
        drawPhotoAppendix(doc, entry.photos, y);
      }
    });

    var firstSubtitle = entries.length > 0 ? ESDRG.format.formatReportSubtitle(entries[0]) : '';
    addPageFooters(doc, firstSubtitle);
    return doc;
  }

  function downloadPdf(entries) {
    var doc = generatePdfDocument(entries);
    var filename = ESDRG.format.buildReportFilename(entries, 'pdf');
    doc.save(filename);
    return filename;
  }

  function createPdfBlob(entries) {
    var doc = generatePdfDocument(entries);
    var filename = ESDRG.format.buildReportFilename(entries, 'pdf');
    var blob = doc.output('blob');
    return { blob: blob, filename: filename };
  }

  ESDRG.pdf = {
    generatePdfDocument: generatePdfDocument,
    downloadPdf: downloadPdf,
    createPdfBlob: createPdfBlob
  };
})(window);

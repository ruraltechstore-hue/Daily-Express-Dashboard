import dejavuSansRegularUrl from 'dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url';
import dejavuSansBoldUrl from 'dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf?url';
import {
  APP_NAME,
  DEFAULT_SUPPORT_PHONE,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '@/config/constants';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import type { Order } from '@/types/database';

export type InvoiceFormat = 'a4' | 'thermal';

export interface InvoiceStoreInfo {
  storeName?: string;
  supportPhone?: string;
  supportEmail?: string;
}

export function resolveSupportPhone(phone?: string | null): string {
  const trimmed = phone?.trim();
  if (!trimmed || trimmed === '+91 98765 43210') {
    return DEFAULT_SUPPORT_PHONE;
  }
  return trimmed;
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function twoDigitsToWords(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one ? `${TENS[ten]}-${ONES[one]}` : TENS[ten];
}

function threeDigitsToWords(n: number): string {
  const hundred = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (rest > 0) parts.push(twoDigitsToWords(rest));
  return parts.join(' ');
}

function integerToIndianWords(num: number): string {
  if (num === 0) return 'Zero';
  const crore = Math.floor(num / 10000000);
  const lakh = Math.floor((num % 10000000) / 100000);
  const thousand = Math.floor((num % 100000) / 1000);
  const remainder = num % 1000;

  const parts: string[] = [];
  if (crore > 0) parts.push(`${integerToIndianWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (remainder > 0) parts.push(threeDigitsToWords(remainder));
  return parts.join(' ');
}

export function numberToIndianCurrencyWords(amount: number): string {
  const safeAmount = Math.max(0, Number(amount) || 0);
  const rupees = Math.floor(safeAmount);
  const paise = Math.round((safeAmount - rupees) * 100);

  if (paise > 0) {
    return `Rupees ${integerToIndianWords(rupees)} and ${twoDigitsToWords(paise)} Paise Only`;
  }
  return `Rupees ${integerToIndianWords(rupees)} Only`;
}

let fontDataPromise: Promise<{ regular: string; bold: string }> | null = null;
let logoDataUrlPromise: Promise<string | null> | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x4000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function getFontBase64Data() {
  if (!fontDataPromise) {
    fontDataPromise = Promise.all([
      fetch(dejavuSansRegularUrl).then((r) => r.arrayBuffer()),
      fetch(dejavuSansBoldUrl).then((r) => r.arrayBuffer()),
    ]).then(([regularBuf, boldBuf]) => ({
      regular: arrayBufferToBase64(regularBuf),
      bold: arrayBufferToBase64(boldBuf),
    }));
  }
  return fontDataPromise;
}

async function getLogoDataUrl(): Promise<string | null> {
  if (!logoDataUrlPromise) {
    logoDataUrlPromise = fetch('/dailyexpress.PNG')
      .then((res) => {
        if (!res.ok) return null;
        return res.blob();
      })
      .then(
        (blob) =>
          new Promise<string | null>((resolve) => {
            if (!blob) {
              resolve(null);
              return;
            }
            const reader = new FileReader();
            reader.onloadend = () =>
              resolve(typeof reader.result === 'string' ? reader.result : null);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
          })
      )
      .catch(() => null);
  }
  return logoDataUrlPromise;
}

export async function downloadOrderInvoicePdf(
  order: Order,
  format: InvoiceFormat,
  storeInfo: InvoiceStoreInfo
) {
  const [{ jsPDF }, { default: autoTable }, QRCode, fonts, logoDataUrl] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
    import('qrcode'),
    getFontBase64Data(),
    getLogoDataUrl(),
  ]);

  const storeName = storeInfo.storeName || APP_NAME;
  const supportPhone = resolveSupportPhone(storeInfo.supportPhone);
  const supportEmail = storeInfo.supportEmail || '';

  const isPaid = order.payment_status === 'success';
  const subtotal = Number(order.subtotal) || 0;
  const deliveryCharge = Number(order.delivery_charge) || 0;
  const platformFee = Number(order.platform_fee) || 0;
  const gstAmount = Number(order.gst_amount) || 0;
  const total = Number(order.total) || 0;

  const customerName = order.order_address?.full_name || order.customer?.full_name || 'Customer';
  const customerPhone = order.order_address?.phone || order.customer?.phone || '';
  const paymentMethodLabel =
    PAYMENT_METHOD_LABELS[order.payment_method] || order.payment_method.toUpperCase();
  const paymentStatusLabel =
    PAYMENT_STATUS_LABELS[order.payment_status] || order.payment_status.toUpperCase();
  const orderStatusLabel = ORDER_STATUS_LABELS[order.order_status] || order.order_status;

  const qrPayload = JSON.stringify({
    order: order.order_number,
    id: order.id,
    total,
    status: order.payment_status,
  });
  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 240,
    margin: 1,
    errorCorrectionLevel: 'M',
  });

  const registerFonts = (doc: InstanceType<typeof jsPDF>) => {
    doc.addFileToVFS('DejaVuSans.ttf', fonts.regular);
    doc.addFont('DejaVuSans.ttf', 'DejaVuSans', 'normal');
    doc.addFileToVFS('DejaVuSans-Bold.ttf', fonts.bold);
    doc.addFont('DejaVuSans-Bold.ttf', 'DejaVuSans', 'bold');
    doc.setFont('DejaVuSans', 'normal');
  };

  if (format === 'thermal') {
    const receiptWidth = 80;
    const margin = 4;
    const usableWidth = receiptWidth - margin * 2; // 72mm
    const lineH = 3.8;

    // Measure document height on a scratch instance first so output is a single exact-height receipt page
    const measureDoc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [receiptWidth, 400],
    });
    registerFonts(measureDoc);
    measureDoc.setFontSize(8);

    const addressText = order.order_address
      ? `${order.order_address.line1}${order.order_address.line2 ? `, ${order.order_address.line2}` : ''}, ${order.order_address.city} - ${order.order_address.pincode}`
      : '';

    let estimatedHeight = 42; // Header + order meta + QR footer
    if (supportPhone) estimatedHeight += lineH;
    if (supportEmail) estimatedHeight += lineH;
    estimatedHeight += 12; // Deliver to block
    if (customerPhone) estimatedHeight += lineH;
    if (addressText) {
      estimatedHeight += measureDoc.splitTextToSize(addressText, usableWidth).length * lineH;
    }

    for (const item of order.order_items || []) {
      const label = `${item.product_name} (${item.product_unit})`;
      const nameLines = measureDoc.splitTextToSize(label, usableWidth - 22);
      estimatedHeight += nameLines.length * lineH + lineH + 2;
    }

    estimatedHeight += 24; // Subtotal + delivery + total
    if (platformFee > 0) estimatedHeight += lineH;
    if (gstAmount > 0) estimatedHeight += lineH;
    estimatedHeight += 14; // Payment section
    if (order.delivery_boy) estimatedHeight += lineH;
    estimatedHeight += 32; // QR code + thank you + bottom breathing room

    const pageHeight = Math.max(120, Math.ceil(estimatedHeight));
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [receiptWidth, pageHeight],
    });
    registerFonts(doc);

    const drawDashedLine = (yPos: number) => {
      doc.setDrawColor('#9CA3AF');
      doc.setLineWidth(0.25);
      doc.setLineDashPattern([1, 1], 0);
      doc.line(margin, yPos, receiptWidth - margin, yPos);
      doc.setLineDashPattern([], 0);
    };

    let y = 7;

    // Store Header
    doc.setTextColor('#111111');
    doc.setFont('DejaVuSans', 'bold');
    doc.setFontSize(10.5);
    const storeLines = doc.splitTextToSize(storeName.toUpperCase(), usableWidth);
    doc.text(storeLines, receiptWidth / 2, y, { align: 'center' });
    y += storeLines.length * 4.4;

    doc.setFont('DejaVuSans', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor('#4B5563');
    doc.text('Dairy & Essentials Delivery', receiptWidth / 2, y, { align: 'center' });
    y += 3.6;

    if (supportPhone) {
      doc.text(`Tel: ${supportPhone}`, receiptWidth / 2, y, { align: 'center' });
      y += 3.6;
    }
    if (supportEmail) {
      const emailLines = doc.splitTextToSize(supportEmail, usableWidth);
      doc.text(emailLines, receiptWidth / 2, y, { align: 'center' });
      y += emailLines.length * 3.6;
    }

    y += 1.5;
    drawDashedLine(y);
    y += 4.5;

    // Order Meta
    doc.setFontSize(8);
    doc.setTextColor('#111111');
    const drawPair = (label: string, value: string, boldValue = false) => {
      doc.setFont('DejaVuSans', 'normal');
      doc.text(label, margin, y);
      doc.setFont('DejaVuSans', boldValue ? 'bold' : 'normal');
      doc.text(value, receiptWidth - margin, y, { align: 'right' });
      y += lineH;
    };

    drawPair('ORDER #:', order.order_number, true);
    drawPair('DATE:', formatDateTime(order.created_at));
    drawPair('STATUS:', orderStatusLabel.toUpperCase());

    y += 1;
    drawDashedLine(y);
    y += 4.5;

    // Customer
    doc.setFont('DejaVuSans', 'bold');
    doc.setFontSize(7.5);
    doc.text('DELIVER TO:', margin, y);
    y += 3.8;

    doc.setFontSize(8);
    const custLines = doc.splitTextToSize(customerName, usableWidth);
    doc.text(custLines, margin, y);
    y += custLines.length * lineH;

    doc.setFont('DejaVuSans', 'normal');
    if (customerPhone) {
      doc.text(`Ph: ${customerPhone}`, margin, y);
      y += lineH;
    }
    if (addressText) {
      doc.setFontSize(7.5);
      doc.setTextColor('#374151');
      const addrLines = doc.splitTextToSize(addressText, usableWidth);
      doc.text(addrLines, margin, y);
      y += addrLines.length * 3.6;
    }

    y += 1.5;
    drawDashedLine(y);
    y += 4.5;

    // Items Header
    doc.setTextColor('#111111');
    doc.setFont('DejaVuSans', 'bold');
    doc.setFontSize(7.5);
    doc.text('ITEM', margin, y);
    doc.text('AMT', receiptWidth - margin, y, { align: 'right' });
    y += 2;
    doc.setDrawColor('#D1D5DB');
    doc.setLineDashPattern([0.8, 0.8], 0);
    doc.line(margin, y, receiptWidth - margin, y);
    doc.setLineDashPattern([], 0);
    y += 4;

    // Items
    for (const item of order.order_items || []) {
      const label = `${item.product_name} (${item.product_unit})`;
      const amountStr = formatCurrency(Number(item.line_total));
      doc.setFont('DejaVuSans', 'bold');
      doc.setFontSize(8);
      const nameLines = doc.splitTextToSize(label, usableWidth - 20);
      doc.text(nameLines, margin, y);
      doc.text(amountStr, receiptWidth - margin, y, { align: 'right' });
      y += nameLines.length * lineH;

      doc.setFont('DejaVuSans', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor('#4B5563');
      doc.text(`${item.quantity} x ${formatCurrency(Number(item.unit_price))}`, margin, y);
      doc.setTextColor('#111111');
      y += 4.2;
    }

    drawDashedLine(y);
    y += 4.5;

    // Totals
    doc.setFontSize(8);
    drawPair('Subtotal', formatCurrency(subtotal));
    drawPair('Delivery', deliveryCharge === 0 ? 'FREE' : formatCurrency(deliveryCharge));
    if (platformFee > 0) drawPair('Platform Fee', formatCurrency(platformFee));
    if (gstAmount > 0) drawPair('GST', formatCurrency(gstAmount));

    y += 0.5;
    drawDashedLine(y);
    y += 4.5;

    doc.setFontSize(9.5);
    doc.setFont('DejaVuSans', 'bold');
    doc.text('TOTAL', margin, y);
    doc.text(formatCurrency(total), receiptWidth - margin, y, { align: 'right' });
    y += 5;

    drawDashedLine(y);
    y += 4.5;

    // Payment & Rider
    doc.setFontSize(8);
    drawPair('Payment:', paymentMethodLabel, true);
    drawPair('Status:', isPaid ? 'PAID' : paymentStatusLabel.toUpperCase(), true);
    if (order.delivery_boy) {
      drawPair('Rider:', order.delivery_boy.full_name);
    }

    y += 3;
    const qrSize = 20;
    doc.addImage(qrDataUrl, 'PNG', (receiptWidth - qrSize) / 2, y, qrSize, qrSize);
    y += qrSize + 4;

    doc.setFont('DejaVuSans', 'bold');
    doc.setFontSize(7.5);
    doc.text('Thank you for shopping with us!', receiptWidth / 2, y, { align: 'center' });

    doc.save(`Receipt-${order.order_number}.pdf`);
    return;
  }

  // Standard A4 Tax Invoice
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  registerFonts(doc);

  const pageWidth = 210;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2; // 182mm
  const rightX = pageWidth - margin; // 196mm

  let y = 14;

  // Store Logo & Left Header
  const logoSize = 13;
  let storeTextX = margin;
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', margin, y, logoSize, logoSize);
      storeTextX = margin + logoSize + 3.5;
    } catch {
      storeTextX = margin;
    }
  }

  doc.setTextColor('#111111');
  doc.setFont('DejaVuSans', 'bold');
  doc.setFontSize(15);
  doc.text(storeName, storeTextX, y + 5);

  doc.setFont('DejaVuSans', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor('#6B7280');
  doc.text('Dairy & Daily Essentials Home Delivery', storeTextX, y + 9.5);

  let leftHeaderY = y + 14.5;
  doc.setTextColor('#4B5563');
  if (supportPhone) {
    doc.text(`Phone: ${supportPhone}`, storeTextX, leftHeaderY);
    leftHeaderY += 4;
  }
  if (supportEmail) {
    doc.text(`Email: ${supportEmail}`, storeTextX, leftHeaderY);
    leftHeaderY += 4;
  }

  // Right Header (Tax Invoice Meta)
  doc.setTextColor('#111111');
  doc.setFont('DejaVuSans', 'bold');
  doc.setFontSize(13);
  doc.text('TAX INVOICE', rightX, y + 4.5, { align: 'right' });

  doc.setFont('DejaVuSans', 'normal');
  doc.setFontSize(8);
  doc.setTextColor('#6B7280');
  doc.text('Original for Recipient', rightX, y + 8.8, { align: 'right' });

  let rightHeaderY = y + 14.5;
  doc.setFontSize(8.5);
  doc.setTextColor('#111111');
  doc.setFont('DejaVuSans', 'bold');
  doc.text(`Invoice / Order #: ${order.order_number}`, rightX, rightHeaderY, { align: 'right' });
  rightHeaderY += 4.2;

  doc.setFont('DejaVuSans', 'normal');
  doc.setTextColor('#374151');
  doc.text(`Order Date: ${formatDateTime(order.created_at)}`, rightX, rightHeaderY, {
    align: 'right',
  });
  rightHeaderY += 4.2;
  doc.text(`Order Status: ${orderStatusLabel}`, rightX, rightHeaderY, { align: 'right' });
  rightHeaderY += 4.2;

  y = Math.max(leftHeaderY, rightHeaderY, y + logoSize + 2) + 2;
  doc.setDrawColor('#111111');
  doc.setLineWidth(0.6);
  doc.line(margin, y, rightX, y);
  y += 6;

  // Billing, Dispatch & QR Section
  const col1X = margin;
  const col1Width = 64;
  const dividerX = col1X + col1Width + 3;
  const col2X = dividerX + 4;
  const col2Width = 79;
  const qrSize = 20;
  const qrBoxX = rightX - qrSize - 2;

  // Col 1: Billed & Delivered To
  let y1 = y;
  doc.setFont('DejaVuSans', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor('#6B7280');
  doc.text('BILLED & DELIVERED TO', col1X, y1);
  y1 += 4.5;

  doc.setFontSize(9.5);
  doc.setTextColor('#111111');
  const custNameLines = doc.splitTextToSize(customerName, col1Width);
  doc.text(custNameLines, col1X, y1);
  y1 += custNameLines.length * 4.2;

  doc.setFont('DejaVuSans', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor('#374151');
  if (customerPhone) {
    doc.text(`Phone: ${customerPhone}`, col1X, y1);
    y1 += 4;
  }
  if (order.order_address) {
    const addrLines = [
      order.order_address.line1,
      order.order_address.line2 || '',
      `${order.order_address.city}, ${order.order_address.state} - ${order.order_address.pincode}`,
    ].filter(Boolean);

    doc.setTextColor('#4B5563');
    for (const line of addrLines) {
      const wrapped = doc.splitTextToSize(line, col1Width);
      doc.text(wrapped, col1X, y1);
      y1 += wrapped.length * 3.9;
    }
  } else {
    doc.setTextColor('#6B7280');
    doc.text('Address not recorded', col1X, y1);
    y1 += 4;
  }

  // Col 2: Payment & Dispatch Details
  let y2 = y;
  doc.setFont('DejaVuSans', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor('#6B7280');
  doc.text('PAYMENT & DISPATCH DETAILS', col2X, y2);
  y2 += 4.5;

  const drawMetaRow = (label: string, value: string, valueColor = '#111111', boldVal = false) => {
    doc.setFont('DejaVuSans', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor('#6B7280');
    doc.text(label, col2X, y2);

    doc.setFont('DejaVuSans', boldVal ? 'bold' : 'normal');
    doc.setTextColor(valueColor);
    const valLines = doc.splitTextToSize(value, col2Width - 32);
    doc.text(valLines, col2X + col2Width, y2, { align: 'right' });
    y2 += Math.max(4.2, valLines.length * 3.9);
  };

  drawMetaRow('Payment Method:', paymentMethodLabel);
  drawMetaRow(
    'Payment Status:',
    isPaid ? 'PAID' : paymentStatusLabel.toUpperCase(),
    isPaid ? '#15803D' : '#B45309',
    true
  );
  if (order.delivery_boy) {
    drawMetaRow('Delivery Partner:', order.delivery_boy.full_name);
  }
  if (order.delivered_at) {
    drawMetaRow('Delivered At:', formatDateTime(order.delivered_at));
  }
  if (order.subscription_id) {
    drawMetaRow('Order Type:', 'Subscription Order');
  }

  // Col 3: QR Code
  doc.setDrawColor('#E5E7EB');
  doc.setLineWidth(0.3);
  doc.roundedRect(qrBoxX, y - 1, qrSize + 2, qrSize + 2, 1.5, 1.5, 'S');
  doc.addImage(qrDataUrl, 'PNG', qrBoxX + 1, y, qrSize, qrSize);
  doc.setFont('DejaVuSans', 'normal');
  doc.setFontSize(7);
  doc.setTextColor('#6B7280');
  doc.text(order.order_number, qrBoxX + (qrSize + 2) / 2, y + qrSize + 4.5, { align: 'center' });
  const y3 = y + qrSize + 6;

  const metaBottomY = Math.max(y1, y2, y3) + 2;
  doc.setDrawColor('#E5E7EB');
  doc.setLineWidth(0.3);
  doc.line(dividerX, y - 1, dividerX, metaBottomY - 3);
  doc.line(margin, metaBottomY, rightX, metaBottomY);

  // Line Items Table
  const tableRows = (order.order_items || []).map((item, idx) => [
    String(idx + 1),
    item.product_name,
    item.product_unit,
    formatCurrency(Number(item.unit_price)),
    String(item.quantity),
    formatCurrency(Number(item.line_total)),
  ]);

  autoTable(doc, {
    startY: metaBottomY + 5,
    margin: { left: margin, right: margin },
    head: [['#', 'Item Description', 'Pack / Unit', 'Unit Price', 'Qty', 'Amount']],
    body: tableRows,
    theme: 'plain',
    styles: {
      font: 'DejaVuSans',
      fontSize: 8.5,
      textColor: '#111111',
      cellPadding: { top: 2.8, right: 2, bottom: 2.8, left: 2 },
      overflow: 'linebreak',
      valign: 'middle',
    },
    headStyles: {
      fillColor: '#F9FAFB',
      textColor: '#374151',
      fontStyle: 'bold',
      fontSize: 8,
      lineWidth: { top: 0.3, bottom: 0.3 },
      lineColor: '#D1D5DB',
    },
    bodyStyles: {
      lineWidth: { bottom: 0.2 },
      lineColor: '#E5E7EB',
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'left', textColor: '#6B7280' },
      1: { cellWidth: 77, halign: 'left' },
      2: { cellWidth: 26, halign: 'left', textColor: '#4B5563' },
      3: { cellWidth: 26, halign: 'right', textColor: '#374151' },
      4: { cellWidth: 14, halign: 'right' },
      5: { cellWidth: 30, halign: 'right', fontStyle: 'bold' },
    },
  });

  const lastTable = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
  y = (lastTable?.finalY ?? metaBottomY + 20) + 6;

  // Ensure Totals + Footer stay cleanly on the page without clipping
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y > pageHeight - 62) {
    doc.addPage();
    y = 18;
  }

  doc.setDrawColor('#D1D5DB');
  doc.setLineWidth(0.35);
  doc.line(margin, y, rightX, y);
  y += 5;

  // Left side: Amount in Words & Customer Notes
  let wordsY = y;
  doc.setFont('DejaVuSans', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor('#6B7280');
  doc.text('AMOUNT IN WORDS', margin, wordsY);
  wordsY += 4;

  doc.setFont('DejaVuSans', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor('#111111');
  const wordLines = doc.splitTextToSize(numberToIndianCurrencyWords(total), 90);
  doc.text(wordLines, margin, wordsY);
  wordsY += wordLines.length * 4 + 3;

  if (order.notes && order.notes !== 'Order placed from app') {
    doc.setFont('DejaVuSans', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor('#6B7280');
    doc.text('CUSTOMER NOTES', margin, wordsY);
    wordsY += 4;

    doc.setFont('DejaVuSans', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor('#374151');
    const noteLines = doc.splitTextToSize(order.notes, 90);
    doc.text(noteLines, margin, wordsY);
    wordsY += noteLines.length * 4;
  }

  // Right side: Financial Totals
  let totalsY = y;
  const totalsLabelX = margin + 100;
  const drawTotalRow = (label: string, value: string) => {
    doc.setFont('DejaVuSans', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor('#6B7280');
    doc.text(label, totalsLabelX, totalsY);
    doc.setTextColor('#111111');
    doc.text(value, rightX, totalsY, { align: 'right' });
    totalsY += 4.8;
  };

  drawTotalRow('Items Subtotal', formatCurrency(subtotal));
  drawTotalRow(
    'Delivery Charge',
    deliveryCharge === 0 ? 'FREE' : formatCurrency(deliveryCharge)
  );
  if (platformFee > 0) drawTotalRow('Platform Fee', formatCurrency(platformFee));
  if (gstAmount > 0) drawTotalRow('GST / Taxes', formatCurrency(gstAmount));

  totalsY += 1;
  doc.setDrawColor('#111111');
  doc.setLineWidth(0.5);
  doc.line(totalsLabelX, totalsY, rightX, totalsY);
  totalsY += 5.5;

  doc.setFont('DejaVuSans', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor('#111111');
  doc.text('Grand Total', totalsLabelX, totalsY);
  doc.text(formatCurrency(total), rightX, totalsY, { align: 'right' });
  totalsY += 5;

  doc.setFont('DejaVuSans', 'normal');
  doc.setFontSize(8);
  doc.setTextColor('#6B7280');
  doc.text(isPaid ? 'Amount Paid' : 'Balance Due', totalsLabelX, totalsY);
  doc.setFont('DejaVuSans', 'bold');
  doc.setTextColor('#111111');
  doc.text(
    isPaid ? formatCurrency(total) : `${formatCurrency(total)} (${paymentMethodLabel})`,
    rightX,
    totalsY,
    { align: 'right' }
  );
  totalsY += 5;

  // Footer
  const footerY = Math.max(Math.max(wordsY, totalsY) + 12, pageHeight - 18);
  doc.setDrawColor('#E5E7EB');
  doc.setLineWidth(0.3);
  doc.line(margin, footerY - 5, rightX, footerY - 5);

  doc.setFont('DejaVuSans', 'normal');
  doc.setFontSize(8);
  doc.setTextColor('#6B7280');
  doc.text(`Thank you for ordering with ${storeName}!`, margin, footerY);
  doc.text('Computer-generated invoice — no signature required.', rightX, footerY, {
    align: 'right',
  });

  // Page numbering if multi-page
  const pageCount = doc.getNumberOfPages();
  if (pageCount > 1) {
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFont('DejaVuSans', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor('#9CA3AF');
      doc.text(`Page ${i} of ${pageCount}`, margin + contentWidth / 2, pageHeight - 8, {
        align: 'center',
      });
    }
  }

  doc.save(`Invoice-${order.order_number}.pdf`);
}

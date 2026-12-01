import { useRef, useState } from 'react';
import { useReactToPrint } from 'react-to-print';
import { QRCodeSVG } from 'qrcode.react';
import { Printer } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useSettings } from '@/features/settings/hooks/use-settings';
import { APP_NAME, ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from '@/config/constants';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import type { Order } from '@/types/database';

type InvoiceFormat = 'a4' | 'thermal';

interface OrderInvoiceDialogProps {
  order: Order;
  open: boolean;
  onOpenChange: (open: boolean) => void;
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

function numberToIndianCurrencyWords(amount: number): string {
  const safeAmount = Math.max(0, Number(amount) || 0);
  const rupees = Math.floor(safeAmount);
  const paise = Math.round((safeAmount - rupees) * 100);

  if (paise > 0) {
    return `Rupees ${integerToIndianWords(rupees)} and ${twoDigitsToWords(paise)} Paise Only`;
  }
  return `Rupees ${integerToIndianWords(rupees)} Only`;
}

export function OrderInvoiceDialog({ order, open, onOpenChange }: OrderInvoiceDialogProps) {
  const [format, setFormat] = useState<InvoiceFormat>('a4');
  const invoiceRef = useRef<HTMLDivElement>(null);
  const { data: settings } = useSettings();

  const storeName = settings?.store_name || APP_NAME;
  const supportPhone = settings?.support_phone || '';
  const supportEmail = settings?.support_email || '';

  const pageStyle =
    format === 'a4'
      ? `
        @page {
          size: A4 portrait;
          margin: 14mm;
        }
        @media print {
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `
      : `
        @page {
          size: 80mm auto;
          margin: 4mm;
        }
        @media print {
          html, body {
            width: 72mm !important;
            max-width: 72mm !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `;

  const handlePrint = useReactToPrint({
    contentRef: invoiceRef,
    documentTitle: `Invoice-${order.order_number}`,
    pageStyle,
    onPrintError: () => {
      toast.error('Failed to prepare invoice for printing');
    },
  });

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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl w-[95vw] max-h-[92vh] flex flex-col p-0 gap-0 overflow-hidden">
        <DialogHeader className="shrink-0 px-6 py-4 pr-12 border-b border-border bg-surface/60 flex flex-col sm:flex-row sm:items-center justify-between space-y-2 sm:space-y-0 gap-3">
          <DialogTitle className="text-base font-semibold">
            Invoice Preview — {order.order_number}
          </DialogTitle>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-[10px] border border-border bg-white p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setFormat('a4')}
                className={`px-3 py-1.5 rounded-[8px] font-medium transition-colors ${
                  format === 'a4'
                    ? 'bg-primary text-white'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                A4 Invoice
              </button>
              <button
                type="button"
                onClick={() => setFormat('thermal')}
                className={`px-3 py-1.5 rounded-[8px] font-medium transition-colors ${
                  format === 'thermal'
                    ? 'bg-primary text-white'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                80mm Receipt
              </button>
            </div>

            <Button size="sm" onClick={() => handlePrint()}>
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </Button>
          </div>
        </DialogHeader>

        <div className="flex-1 min-h-0 bg-neutral-100 p-4 sm:p-6 overflow-y-auto overflow-x-auto">
          {format === 'a4' ? (
            <div
              ref={invoiceRef}
              className="mx-auto w-full max-w-[210mm] box-border bg-white text-[#111111] p-6 sm:p-10 shadow-sm print:max-w-none print:w-full print:shadow-none print:p-0 text-[13px] leading-relaxed"
            >
              {/* Header */}
              <div className="flex flex-col sm:flex-row print:flex-row items-start justify-between gap-6 pb-6 border-b-2 border-[#111111]">
                <div className="flex items-start gap-3.5 min-w-0">
                  <img
                    src="/dailyexpress.PNG"
                    alt={storeName}
                    className="h-12 w-12 object-contain shrink-0"
                  />
                  <div className="min-w-0">
                    <h1 className="text-xl font-bold tracking-tight text-[#111111] break-words">
                      {storeName}
                    </h1>
                    <p className="text-xs text-[#6B7280] mt-0.5">
                      Dairy &amp; Daily Essentials Home Delivery
                    </p>
                    <div className="text-xs text-[#4B5563] mt-1.5 space-y-0.5 break-words">
                      {supportPhone && <p>Phone: {supportPhone}</p>}
                      {supportEmail && <p className="break-all">Email: {supportEmail}</p>}
                    </div>
                  </div>
                </div>

                <div className="text-left sm:text-right print:text-right shrink-0">
                  <p className="text-lg font-bold tracking-wide uppercase text-[#111111]">
                    Tax Invoice
                  </p>
                  <p className="text-xs text-[#6B7280]">Original for Recipient</p>
                  <div className="mt-2.5 space-y-0.5 text-xs">
                    <p>
                      <span className="text-[#6B7280]">Invoice / Order #: </span>
                      <span className="font-semibold font-mono text-[#111111]">
                        {order.order_number}
                      </span>
                    </p>
                    <p>
                      <span className="text-[#6B7280]">Order Date: </span>
                      <span className="font-medium text-[#111111]">
                        {formatDateTime(order.created_at)}
                      </span>
                    </p>
                    <p>
                      <span className="text-[#6B7280]">Order Status: </span>
                      <span className="font-medium text-[#111111]">{orderStatusLabel}</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Billing, Shipping & Dispatch Meta */}
              <div className="flex flex-col sm:flex-row print:flex-row items-stretch justify-between gap-4 py-5 border-b border-[#E5E7EB]">
                <div className="flex-1 min-w-0 pr-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] mb-1.5">
                    Billed &amp; Delivered To
                  </p>
                  <p className="font-semibold text-[#111111] break-words">{customerName}</p>
                  {customerPhone && (
                    <p className="text-xs text-[#374151] mt-0.5">Phone: {customerPhone}</p>
                  )}
                  {order.order_address ? (
                    <div className="text-xs text-[#4B5563] mt-1.5 space-y-0.5 break-words">
                      <p>{order.order_address.line1}</p>
                      {order.order_address.line2 && <p>{order.order_address.line2}</p>}
                      <p>
                        {order.order_address.city}, {order.order_address.state} -{' '}
                        {order.order_address.pincode}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-[#6B7280] mt-1">Address not recorded</p>
                  )}
                </div>

                <div className="flex-1 min-w-0 sm:border-l print:border-l border-[#E5E7EB] sm:pl-4 print:pl-4 space-y-1.5 text-xs">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] mb-1.5">
                    Payment &amp; Dispatch Details
                  </p>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6B7280] shrink-0">Payment Method:</span>
                    <span className="font-medium text-[#111111] text-right break-words">
                      {paymentMethodLabel}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6B7280] shrink-0">Payment Status:</span>
                    <span
                      className={`font-semibold text-right ${
                        isPaid ? 'text-[#15803D]' : 'text-[#B45309]'
                      }`}
                    >
                      {isPaid ? 'PAID' : paymentStatusLabel.toUpperCase()}
                    </span>
                  </div>
                  {order.delivery_boy && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6B7280] shrink-0">Delivery Partner:</span>
                      <span className="font-medium text-[#111111] text-right break-words">
                        {order.delivery_boy.full_name}
                      </span>
                    </div>
                  )}
                  {order.delivered_at && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6B7280] shrink-0">Delivered At:</span>
                      <span className="font-medium text-[#111111] text-right">
                        {formatDateTime(order.delivered_at)}
                      </span>
                    </div>
                  )}
                  {order.subscription_id && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6B7280] shrink-0">Order Type:</span>
                      <span className="font-medium text-[#111111] text-right">
                        Subscription Order
                      </span>
                    </div>
                  )}
                </div>

                <div className="shrink-0 flex flex-col items-start sm:items-end print:items-end justify-center">
                  <div className="p-1.5 border border-[#E5E7EB] rounded-[6px] bg-white">
                    <QRCodeSVG value={qrPayload} size={64} level="M" />
                  </div>
                  <span className="text-[10px] text-[#6B7280] mt-1 font-mono">
                    {order.order_number}
                  </span>
                </div>
              </div>

              {/* Line Items Table */}
              <div className="mt-5 overflow-x-auto print:overflow-visible">
                <table className="w-full border-collapse text-xs">
                  <thead style={{ display: 'table-header-group' }}>
                    <tr className="bg-[#F9FAFB] border-y border-[#D1D5DB] text-[#374151]">
                      <th className="py-2.5 px-2 text-left font-semibold w-8">#</th>
                      <th className="py-2.5 px-2 text-left font-semibold">Item Description</th>
                      <th className="py-2.5 px-2 text-left font-semibold whitespace-nowrap">
                        Pack / Unit
                      </th>
                      <th className="py-2.5 px-2 text-right font-semibold whitespace-nowrap">
                        Unit Price
                      </th>
                      <th className="py-2.5 px-2 text-right font-semibold whitespace-nowrap">
                        Qty
                      </th>
                      <th className="py-2.5 px-2 text-right font-semibold whitespace-nowrap">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {order.order_items?.map((item, index) => (
                      <tr key={item.id} style={{ breakInside: 'avoid' }}>
                        <td className="py-2.5 px-2 text-[#6B7280] tabular-nums">{index + 1}</td>
                        <td className="py-2.5 px-2 font-medium text-[#111111] break-words">
                          {item.product_name}
                        </td>
                        <td className="py-2.5 px-2 text-[#4B5563] whitespace-nowrap">
                          {item.product_unit}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap text-[#374151]">
                          {formatCurrency(Number(item.unit_price))}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap text-[#111111]">
                          {item.quantity}
                        </td>
                        <td className="py-2.5 px-2 text-right font-semibold tabular-nums whitespace-nowrap text-[#111111]">
                          {formatCurrency(Number(item.line_total))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals & Notes */}
              <div
                className="mt-6 pt-4 border-t border-[#D1D5DB] grid grid-cols-1 sm:grid-cols-12 print:grid-cols-12 gap-6 items-start"
                style={{ breakInside: 'avoid' }}
              >
                <div className="sm:col-span-6 print:col-span-6 min-w-0 space-y-3 text-xs">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                      Amount in Words
                    </p>
                    <p className="font-medium text-[#111111] mt-0.5 break-words">
                      {numberToIndianCurrencyWords(total)}
                    </p>
                  </div>

                  {order.notes && order.notes !== 'Order placed from app' && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                        Customer Notes
                      </p>
                      <p className="text-[#374151] mt-0.5 break-words">{order.notes}</p>
                    </div>
                  )}
                </div>

                <div className="sm:col-span-6 print:col-span-6 min-w-0 space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6B7280]">Items Subtotal</span>
                    <span className="font-medium tabular-nums whitespace-nowrap">
                      {formatCurrency(subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#6B7280]">Delivery Charge</span>
                    <span className="font-medium tabular-nums whitespace-nowrap">
                      {deliveryCharge === 0 ? 'FREE' : formatCurrency(deliveryCharge)}
                    </span>
                  </div>
                  {platformFee > 0 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6B7280]">Platform Fee</span>
                      <span className="font-medium tabular-nums whitespace-nowrap">
                        {formatCurrency(platformFee)}
                      </span>
                    </div>
                  )}
                  {gstAmount > 0 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6B7280]">GST / Taxes</span>
                      <span className="font-medium tabular-nums whitespace-nowrap">
                        {formatCurrency(gstAmount)}
                      </span>
                    </div>
                  )}

                  <div className="pt-2 border-t-2 border-[#111111] flex justify-between items-baseline gap-2 text-sm font-bold">
                    <span>Grand Total</span>
                    <span className="text-base tabular-nums whitespace-nowrap">
                      {formatCurrency(total)}
                    </span>
                  </div>

                  <div className="flex justify-between gap-2 text-[11px] text-[#6B7280] pt-1">
                    <span className="shrink-0">{isPaid ? 'Amount Paid' : 'Balance Due'}</span>
                    <span className="font-semibold text-[#111111] tabular-nums text-right break-words">
                      {isPaid
                        ? formatCurrency(total)
                        : `${formatCurrency(total)} (${paymentMethodLabel})`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="mt-10 pt-4 border-t border-[#E5E7EB] flex flex-col sm:flex-row print:flex-row items-start sm:items-center print:items-center justify-between gap-2 text-[11px] text-[#6B7280]">
                <p>Thank you for ordering with {storeName}!</p>
                <p>Computer-generated invoice — no signature required.</p>
              </div>
            </div>
          ) : (
            /* 80mm Thermal POS Receipt */
            <div
              ref={invoiceRef}
              className="mx-auto w-[80mm] max-w-full box-border bg-white text-[#111111] p-4 shadow-sm print:w-[72mm] print:max-w-[72mm] print:shadow-none print:p-0 font-mono text-[10.5px] leading-snug break-words"
            >
              <div className="text-center pb-3 border-b border-dashed border-[#9CA3AF]">
                <p className="text-sm font-bold uppercase tracking-wide break-words">
                  {storeName}
                </p>
                <p className="text-[10px] text-[#4B5563]">Dairy &amp; Essentials Delivery</p>
                {supportPhone && <p className="text-[10px] mt-0.5 break-all">Tel: {supportPhone}</p>}
                {supportEmail && <p className="text-[10px] break-all">{supportEmail}</p>}
              </div>

              <div className="py-2.5 border-b border-dashed border-[#9CA3AF] space-y-0.5">
                <div className="flex justify-between gap-2">
                  <span className="shrink-0">ORDER #:</span>
                  <span className="font-bold text-right break-all">{order.order_number}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="shrink-0">DATE:</span>
                  <span className="text-right">{formatDateTime(order.created_at)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="shrink-0">STATUS:</span>
                  <span className="uppercase text-right">{orderStatusLabel}</span>
                </div>
              </div>

              <div className="py-2.5 border-b border-dashed border-[#9CA3AF] space-y-0.5">
                <p className="font-bold uppercase text-[10px]">Deliver To:</p>
                <p className="font-semibold break-words">{customerName}</p>
                {customerPhone && <p className="break-all">Ph: {customerPhone}</p>}
                {order.order_address && (
                  <p className="text-[10px] text-[#374151] break-words">
                    {order.order_address.line1}
                    {order.order_address.line2 ? `, ${order.order_address.line2}` : ''},{' '}
                    {order.order_address.city} - {order.order_address.pincode}
                  </p>
                )}
              </div>

              <div className="py-2.5 border-b border-dashed border-[#9CA3AF]">
                <div className="flex justify-between gap-2 font-bold border-b border-dashed border-[#D1D5DB] pb-1 mb-1.5 text-[10px]">
                  <span>ITEM</span>
                  <span>AMT</span>
                </div>
                <div className="space-y-1.5">
                  {order.order_items?.map((item) => (
                    <div key={item.id}>
                      <div className="flex justify-between items-start gap-2">
                        <span className="font-medium min-w-0 flex-1 break-words">
                          {item.product_name} ({item.product_unit})
                        </span>
                        <span className="font-semibold shrink-0 tabular-nums whitespace-nowrap">
                          {formatCurrency(Number(item.line_total))}
                        </span>
                      </div>
                      <p className="text-[10px] text-[#4B5563]">
                        {item.quantity} x {formatCurrency(Number(item.unit_price))}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="py-2.5 border-b border-dashed border-[#9CA3AF] space-y-1">
                <div className="flex justify-between gap-2">
                  <span>Subtotal</span>
                  <span className="tabular-nums whitespace-nowrap">
                    {formatCurrency(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Delivery</span>
                  <span className="tabular-nums whitespace-nowrap">
                    {deliveryCharge === 0 ? 'FREE' : formatCurrency(deliveryCharge)}
                  </span>
                </div>
                {platformFee > 0 && (
                  <div className="flex justify-between gap-2">
                    <span>Platform Fee</span>
                    <span className="tabular-nums whitespace-nowrap">
                      {formatCurrency(platformFee)}
                    </span>
                  </div>
                )}
                {gstAmount > 0 && (
                  <div className="flex justify-between gap-2">
                    <span>GST</span>
                    <span className="tabular-nums whitespace-nowrap">
                      {formatCurrency(gstAmount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-2 text-xs font-bold pt-1.5 border-t border-dashed border-[#9CA3AF]">
                  <span>TOTAL</span>
                  <span className="tabular-nums whitespace-nowrap">{formatCurrency(total)}</span>
                </div>
              </div>

              <div className="py-2.5 border-b border-dashed border-[#9CA3AF] space-y-0.5">
                <div className="flex justify-between gap-2">
                  <span className="shrink-0">Payment:</span>
                  <span className="font-semibold text-right break-words">
                    {paymentMethodLabel}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="shrink-0">Status:</span>
                  <span className="font-bold text-right">
                    {isPaid ? 'PAID' : paymentStatusLabel.toUpperCase()}
                  </span>
                </div>
                {order.delivery_boy && (
                  <div className="flex justify-between gap-2">
                    <span className="shrink-0">Rider:</span>
                    <span className="text-right break-words">{order.delivery_boy.full_name}</span>
                  </div>
                )}
              </div>

              <div className="pt-3 flex flex-col items-center text-center space-y-1.5">
                <QRCodeSVG value={qrPayload} size={64} level="M" />
                <p className="text-[10px] font-semibold">Thank you for shopping with us!</p>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

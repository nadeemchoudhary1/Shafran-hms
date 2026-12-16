import React from 'react'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { formatDate, formatDateTime } from '../../utils/dates.js'
import * as billingService from '../../api/billingService.js'

export default function PrintableBill({ bill, patient, payments = [] }) {
  const { t } = useTranslation()

  if (!bill || !patient) return null

  const items = bill.items || []

  return (
    <div className="printable-bill hidden print:block bg-white text-black p-6 font-sans text-xs max-w-4xl mx-auto">
      {/* Hospital Header */}
      <div className="printable-bill-header flex items-center justify-between border-b-2 border-black pb-4 mb-4">
        <div className="flex items-center gap-3">
          <img src="/favicon.png" alt="Shafran Logo" className="h-12 w-auto object-contain" />
          <div>
            <h1 className="text-base font-bold uppercase tracking-wide">{t('billingPrint.hospitalName')}</h1>
            <p className="text-[11px] text-gray-600">{t('billingPrint.hospitalAddress')}</p>
            <p className="text-[11px] text-gray-600">{t('billingPrint.hospitalContact')}</p>
          </div>
        </div>
        <div className="text-right">
          <h2 className="text-lg font-bold text-gray-900 tracking-wider">{t('billingPrint.invoice')}</h2>
          <p className="font-mono text-sm font-semibold">{bill.billNo}</p>
          <p className="text-xs text-gray-600">{t('billingPrint.invoiceDate')}: {formatDate(bill.billDate)}</p>
        </div>
      </div>

      {/* Patient Information & Bill Status Box */}
      <div className="grid grid-cols-2 gap-4 border border-gray-300 rounded p-3 mb-4 bg-gray-50/50">
        <div>
          <p className="font-semibold text-gray-700 uppercase tracking-wider text-[10px] mb-1">{t('billingPrint.patientInformation')}</p>
          <p className="font-bold text-sm text-gray-900">{patient.name}</p>
          <p className="text-gray-700">{t('billingPrint.mrn')}: <span className="font-mono">{patient.mrn}</span></p>
          <p className="text-gray-700">{t('common.age')} / {t('common.gender')}: {patient.age ?? '—'} / {patient.gender ?? '—'}</p>
          {patient.phone && <p className="text-gray-700">{t('common.phone')}: {patient.phone}</p>}
        </div>
        <div className="text-right">
          <p className="font-semibold text-gray-700 uppercase tracking-wider text-[10px] mb-1">{t('billingPrint.status')}</p>
          <p className="text-gray-700">{t('billingPrint.visitNo')}: <span className="font-mono">{bill.visitId?.visitNo || bill.visitId || '—'}</span></p>
          <p className="text-gray-700">{t('billingPrint.status')}: <span className="font-semibold">{bill.billStatus}</span></p>
          <p className="text-gray-700">{t('billing.paymentStatus')}: <span className="font-semibold">{bill.paymentStatus}</span></p>
        </div>
      </div>

      {/* Charge Details Table */}
      <div className="mb-4">
        <h3 className="font-bold text-xs uppercase tracking-wide text-gray-800 mb-1.5">{t('billingPrint.chargeDetails')}</h3>
        <table className="w-full text-left border-collapse border border-gray-300">
          <thead>
            <tr className="bg-gray-100 border-b border-gray-300 font-semibold text-[11px]">
              <th className="py-1.5 px-2 w-8 text-center">{t('billingPrint.no')}</th>
              <th className="py-1.5 px-2">{t('billingPrint.description')}</th>
              <th className="py-1.5 px-2 w-24">{t('billingPrint.code')}</th>
              <th className="py-1.5 px-2 w-16 text-center">{t('billingPrint.quantity')}</th>
              <th className="py-1.5 px-2 w-24 text-right">{t('billingPrint.unitPrice')}</th>
              <th className="py-1.5 px-2 w-28 text-right">{t('billingPrint.total')}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={item._id || index} className="border-b border-gray-200">
                <td className="py-1.5 px-2 text-center text-gray-600">{index + 1}</td>
                <td className="py-1.5 px-2 font-medium">{item.description}</td>
                <td className="py-1.5 px-2 font-mono text-gray-600">{item.serviceCode || '—'}</td>
                <td className="py-1.5 px-2 text-center font-mono">{item.quantity}</td>
                <td className="py-1.5 px-2 text-right font-mono">{billingService.formatMoney(item.unitPriceMinor)}</td>
                <td className="py-1.5 px-2 text-right font-mono font-semibold">{billingService.formatMoney(item.lineTotalMinor)}</td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={6} className="py-3 text-center text-gray-500 italic">No line items.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Financial Totals */}
      <div className="flex justify-end mb-4">
        <div className="w-64 flex flex-col gap-1 border border-gray-300 rounded p-2.5 bg-gray-50/30 text-xs">
          <div className="flex justify-between text-gray-700">
            <span>{t('billingPrint.subtotal')}</span>
            <span className="font-mono">{billingService.formatMoney(bill.subtotalMinor)}</span>
          </div>
          {bill.discountAmountMinor > 0 && (
            <div className="flex justify-between text-gray-700">
              <span>{t('billingPrint.discount')} {bill.discountReason ? `(${bill.discountReason})` : ''}</span>
              <span className="font-mono">-{billingService.formatMoney(bill.discountAmountMinor)}</span>
            </div>
          )}
          {bill.taxAmountMinor > 0 && (
            <div className="flex justify-between text-gray-700">
              <span>{t('billingPrint.tax')}</span>
              <span className="font-mono">{billingService.formatMoney(bill.taxAmountMinor)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-sm text-black border-t border-gray-400 pt-1 mt-1">
            <span>{t('billingPrint.grandTotal')}</span>
            <span className="font-mono">{billingService.formatMoney(bill.totalMinor)}</span>
          </div>
          <div className="flex justify-between text-gray-700 pt-0.5">
            <span>{t('billingPrint.paidAmount')}</span>
            <span className="font-mono">{billingService.formatMoney(bill.paidAmountMinor)}</span>
          </div>
          <div className="flex justify-between font-bold text-black border-t border-gray-300 pt-1 mt-0.5">
            <span>{t('billingPrint.balanceDue')}</span>
            <span className="font-mono">{billingService.formatMoney(bill.balanceMinor)}</span>
          </div>
        </div>
      </div>

      {/* Payment History Table */}
      <div className="mb-6 printable-bill-footer">
        <h3 className="font-bold text-xs uppercase tracking-wide text-gray-800 mb-1.5">{t('billingPrint.paymentHistory')}</h3>
        {payments && payments.length > 0 ? (
          <table className="w-full text-left border-collapse border border-gray-300">
            <thead>
              <tr className="bg-gray-100 border-b border-gray-300 font-semibold text-[11px]">
                <th className="py-1 px-2">{t('billingPrint.receiptNo')}</th>
                <th className="py-1 px-2">{t('billingPrint.paymentDate')}</th>
                <th className="py-1 px-2">{t('billingPrint.paymentMethod')}</th>
                <th className="py-1 px-2">{t('billingPrint.transactionRef')}</th>
                <th className="py-1 px-2 text-right">{t('billingPrint.amountPaid')}</th>
              </tr>
            </thead>
            <tbody>
              {payments.map(p => (
                <tr key={p._id} className="border-b border-gray-200">
                  <td className="py-1 px-2 font-mono">{p.receiptNo}</td>
                  <td className="py-1 px-2 text-gray-700">{formatDateTime(p.paidAt)}</td>
                  <td className="py-1 px-2">{p.method}</td>
                  <td className="py-1 px-2 font-mono text-gray-600">{p.referenceNumber || p.transactionRef || '—'}</td>
                  <td className="py-1 px-2 text-right font-mono font-semibold">{billingService.formatMoney(p.amountMinor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-xs text-gray-500 italic border border-gray-200 rounded p-2">{t('billingPrint.noPayments')}</p>
        )}
      </div>

      {/* Signatures & Footer Notice */}
      <div className="pt-6 border-t border-gray-400 mt-6 grid grid-cols-2 gap-8 printable-bill-footer">
        <div className="text-center pt-8">
          <div className="border-t border-dashed border-gray-500 pt-1 text-gray-700 font-medium">{t('billingPrint.patientSignature')}</div>
        </div>
        <div className="text-center pt-8">
          <div className="border-t border-dashed border-gray-500 pt-1 text-gray-700 font-medium">{t('billingPrint.authorizedSignature')}</div>
        </div>
      </div>
      <div className="text-center text-[10px] text-gray-500 mt-6 pt-2 border-t border-gray-200">
        {t('billingPrint.computerGeneratedNotice')}
      </div>
    </div>
  )
}

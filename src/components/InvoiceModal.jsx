import { useEffect } from 'react'

// Build the invoice data shape from the sales rows returned by process_cart_sale.
// `rows` items must include: qty, unit_price, total, amount_paid, balance_due,
// and either books(title) or a plain `title`.
export function buildInvoice({ invoiceNo, rows, customer, cashPaid, creditUsed }) {
  const items = rows.map((r) => ({
    title: r.books?.title || r.title || 'Book',
    qty: Number(r.qty),
    unit_price: Number(r.unit_price),
    total: Number(r.total),
  }))
  const subtotal = items.reduce((s, i) => s + i.total, 0)
  const paidRows = rows.reduce((s, r) => s + Number(r.amount_paid || 0), 0)
  const due = rows.reduce((s, r) => s + Number(r.balance_due || 0), 0)
  return {
    invoiceNo,
    date: new Date().toISOString(),
    customer: customer ? { name: customer.name, phone: customer.phone, address: customer.address } : null,
    items,
    subtotal,
    creditUsed: Number(creditUsed || 0),
    cashPaid: Number(cashPaid || 0),
    paid: paidRows,
    due,
    // paid == rows' amount_paid which the RPC records as credit+cash; keeping
    // the customer-facing split explicit avoids double counting.
    total: subtotal,
  }
}

export default function InvoiceModal({ invoice, onClose }) {
  useEffect(() => {
    if (!invoice) return
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [invoice, onClose])

  if (!invoice) return null
  const { items, subtotal, creditUsed, cashPaid, paid, due, customer, invoiceNo, date } = invoice

  return (
    <>
      <div className="sheet-backdrop" onClick={onClose}>
        <div onClick={(e) => e.stopPropagation()} className="sheet-panel" role="dialog" aria-label="Invoice">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-bold text-lg">Invoice</h2>
              <p className="text-xs text-slate-500">{invoiceNo} · {new Date(date).toLocaleString()}</p>
            </div>
            <button onClick={onClose} aria-label="Close invoice"
              className="text-slate-500 text-2xl leading-none px-2">×</button>
          </div>

          {customer && (
            <div className="text-sm bg-slate-50 rounded-xl px-3 py-2">
              <p className="font-semibold">{customer.name}</p>
              {customer.phone && <p className="text-xs text-slate-500">{customer.phone}</p>}
              {customer.address && <p className="text-xs text-slate-500">{customer.address}</p>}
            </div>
          )}

          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b">
                <th className="py-1">Item</th>
                <th className="py-1 text-center">Qty</th>
                <th className="py-1 text-right">Price</th>
                <th className="py-1 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it, i) => (
                <tr key={i} className="border-b last:border-b-0">
                  <td className="py-1.5 pr-2">{it.title}</td>
                  <td className="py-1.5 text-center">{it.qty}</td>
                  <td className="py-1.5 text-right">₦{it.unit_price.toLocaleString()}</td>
                  <td className="py-1.5 text-right">₦{it.total.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="text-sm space-y-1 bg-slate-50 rounded-xl px-3 py-2">
            <div className="flex justify-between"><span>Subtotal</span><b>₦{subtotal.toLocaleString()}</b></div>
            {creditUsed > 0 && (
              <div className="flex justify-between text-green-700"><span>Credit applied</span><span>−₦{creditUsed.toLocaleString()}</span></div>
            )}
            {cashPaid > 0 && (
              <div className="flex justify-between"><span>Cash paid</span><span>₦{cashPaid.toLocaleString()}</span></div>
            )}
            <div className="flex justify-between"><span>Total paid</span><span>₦{paid.toLocaleString()}</span></div>
            {due > 0
              ? <div className="flex justify-between text-red-600 font-semibold"><span>Balance due</span><span>₦{due.toLocaleString()}</span></div>
              : <div className="flex justify-between text-green-700 font-semibold"><span>Fully paid</span><span>✓</span></div>}
          </div>

          <div className="sheet-actions flex gap-2">
            <button onClick={() => window.print()} className="flex-1 bg-[#1e3a5f] text-white rounded-xl p-3 font-semibold">
              Print / Save PDF
            </button>
            <button onClick={onClose} className="flex-1 bg-slate-100 rounded-xl p-3 font-semibold">
              Done
            </button>
          </div>
        </div>
      </div>

      {/* Print-only version, reusing the existing print-area pipeline */}
      <div className="print-area">
        <h1>Invoice</h1>
        <p className="meta">{invoiceNo} · {new Date(date).toLocaleString()}</p>
        {customer && (
          <p className="meta">
            Bill to: <b>{customer.name}</b>{customer.phone ? ` · ${customer.phone}` : ''}{customer.address ? ` · ${customer.address}` : ''}
          </p>
        )}
        <table>
          <thead><tr><th>#</th><th>Item</th><th className="num">Qty</th><th className="num">Unit price</th><th className="num">Total</th></tr></thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={i}>
                <td>{i + 1}</td><td>{it.title}</td>
                <td className="num">{it.qty}</td>
                <td className="num">{it.unit_price.toLocaleString()}</td>
                <td className="num">{it.total.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="total">
          Subtotal: NGN {subtotal.toLocaleString()}
          {creditUsed > 0 && <> · Credit: NGN {creditUsed.toLocaleString()}</>}
          {cashPaid > 0 && <> · Cash: NGN {cashPaid.toLocaleString()}</>}
          {' '}· Paid: NGN {paid.toLocaleString()}
          {due > 0 ? <> · Balance due: NGN {due.toLocaleString()}</> : ' · Fully paid'}
        </p>
      </div>
    </>
  )
}

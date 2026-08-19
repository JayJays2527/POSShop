import { formatMoney, formatThaiDateTime } from '@/lib/format'
import type { SaleDetail } from '@/lib/queries'

const METHOD_LABEL: Record<string, string> = {
  CASH: 'เงินสด',
  TRANSFER: 'โอนเงิน',
  QR: 'QR พร้อมเพย์',
}

/** ใบเสร็จขนาด 300px — สไตล์ .receipt จาก design system, พิมพ์ผ่าน browser ได้ */
export function Receipt({ sale }: { sale: SaleDetail }) {
  return (
    <div className="receipt" id="receipt-print-area">
      <div className="text-center text-[13px] font-bold">JAY POS</div>
      <div className="text-center text-[10px] text-[var(--slate)]">สาขาสำนักงานใหญ่</div>
      <hr />

      <div className="r-row">
        <span>เลขที่บิล</span>
        <span>{sale.saleNumber}</span>
      </div>
      <div className="r-row">
        <span>วันที่</span>
        <span>{formatThaiDateTime(sale.createdAt)}</span>
      </div>
      <div className="r-row">
        <span>แคชเชียร์</span>
        <span>{sale.cashierName}</span>
      </div>
      <hr />

      {sale.items.map((item) => (
        <div key={item.id} className="r-row">
          <span>
            {item.productName} x{item.quantity}
          </span>
          <span>{formatMoney(item.subtotal)}</span>
        </div>
      ))}
      <hr />

      <div className="r-row">
        <span>ยอดรวม</span>
        <span>{formatMoney(sale.subtotal)}</span>
      </div>
      <div className="r-row">
        <span>ส่วนลด</span>
        <span>{formatMoney(sale.discount)}</span>
      </div>
      <div className="r-row font-bold">
        <span>สุทธิ</span>
        <span>{formatMoney(sale.total)}</span>
      </div>
      <div className="r-row">
        <span>ชำระโดย</span>
        <span>{METHOD_LABEL[sale.paymentMethod] ?? sale.paymentMethod}</span>
      </div>
      {sale.paymentMethod === 'CASH' && (
        <>
          <div className="r-row">
            <span>รับเงินสด</span>
            <span>{formatMoney(sale.amountReceived)}</span>
          </div>
          <div className="r-row">
            <span>เงินทอน</span>
            <span>{formatMoney(sale.changeDue)}</span>
          </div>
        </>
      )}
      <hr />

      {sale.status === 'VOIDED' && (
        <div className="text-center text-[11px] font-bold text-[var(--red-600)]">
          *** บิลนี้ถูกยกเลิกแล้ว ***
        </div>
      )}
      <div className="text-center text-[10px] text-[var(--slate)]">ขอบคุณที่ใช้บริการ</div>
    </div>
  )
}

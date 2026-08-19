import { formatNumber, formatRelativeDay } from '@/lib/format'
import type { TransactionRow } from '@/lib/queries'
import { IconBoxSmall } from '@/components/icons'

type Props = {
  title: string
  transactions: TransactionRow[]
  emptyLabel: string
}

export function RecentTransactionsPanel({ title, transactions, emptyLabel }: Props) {
  return (
    <div className="card-ui self-start">
      <div className="panel-head">
        <h3>{title}</h3>
        <span className="t-small num">{formatNumber(transactions.length)} รายการ</span>
      </div>

      {transactions.length === 0 ? (
        <div className="empty-state">
          <IconBoxSmall className="icon icon-xl" />
          <h3>{emptyLabel}</h3>
        </div>
      ) : (
        <div className="datatable-wrap rounded-none border-0">
          <table>
            <tbody>
              {transactions.map((tx) => (
                <tr key={tx.id}>
                  <td>
                    <div className="t-small font-semibold text-[var(--ink)]">{tx.product.name}</div>
                    <div className="t-caption">
                      {tx.note ? `${tx.note} · ` : ''}
                      {formatRelativeDay(tx.createdAt)}
                    </div>
                  </td>
                  <td
                    className="num text-right font-bold whitespace-nowrap"
                    style={{ color: tx.type === 'IN' ? 'var(--green-600)' : 'var(--red-600)' }}
                  >
                    {tx.type === 'IN' ? '+' : '−'}
                    {formatNumber(tx.quantity)} {tx.product.unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

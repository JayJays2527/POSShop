'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { deleteProduct } from '@/lib/actions/products'
import { IconTrash } from '@/components/icons'

type Props = {
  product: { id: string; name: string; sku: string; quantity: number; unit: string }
}

export function DeleteProductButton({ product }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)

  async function handleDelete() {
    setPending(true)
    const formData = new FormData()
    formData.set('id', product.id)
    const result = await deleteProduct(formData)
    setPending(false)

    if (!result.ok) {
      toast.error(result.error)
      return
    }

    toast.success(result.message)
    setOpen(false)
    router.refresh()
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <button type="button" className="btn btn-danger btn-sm" title={`ลบ ${product.name}`}>
          <IconTrash className="icon icon-sm" />
          ลบ
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="t-h3">ยืนยันการลบสินค้า</AlertDialogTitle>
          <AlertDialogDescription className="t-body">
            ต้องการลบ <strong className="text-[var(--ink)]">{product.name}</strong> ({product.sku})
            ออกจากระบบใช่หรือไม่?
            {product.quantity > 0 && (
              <>
                {' '}
                สินค้านี้ยังมียอดคงเหลือ{' '}
                <strong className="text-[var(--red-600)]">
                  {product.quantity} {product.unit}
                </strong>{' '}
                อยู่ในคลัง
              </>
            )}{' '}
            ประวัติการเคลื่อนไหวทั้งหมดของสินค้านี้จะถูกลบไปด้วย และย้อนกลับไม่ได้
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="btn btn-ghost" disabled={pending}>
            ยกเลิก
          </AlertDialogCancel>
          <AlertDialogAction
            className="btn btn-danger-solid"
            onClick={(event) => {
              event.preventDefault()
              void handleDelete()
            }}
            disabled={pending}
          >
            {pending ? 'กำลังลบ…' : 'ลบสินค้า'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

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
import { deleteCategory } from '@/lib/actions/categories'
import { IconTrash, IconWarning } from '@/components/icons'

type Props = {
  category: { id: string; name: string; productCount: number }
}

export function DeleteCategoryButton({ category }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)

  const blocked = category.productCount > 0

  async function handleDelete() {
    setPending(true)
    const formData = new FormData()
    formData.set('id', category.id)
    const result = await deleteCategory(formData)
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
        <button
          type="button"
          className="btn btn-danger btn-sm"
          title={blocked ? 'ลบไม่ได้ — ยังมีสินค้าผูกอยู่' : `ลบ ${category.name}`}
        >
          <IconTrash className="icon icon-sm" />
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="t-h3">
            ลบหมวดหมู่ &quot;{category.name}&quot;
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            {blocked ? (
              <div className="alert-banner danger">
                <IconWarning className="icon" />
                <span>
                  ลบไม่ได้ เนื่องจากยังมีสินค้าผูกอยู่กับหมวดหมู่นี้{' '}
                  <strong>{category.productCount} รายการ</strong> — กรุณาย้ายสินค้าไปหมวดหมู่อื่นก่อน
                </span>
              </div>
            ) : (
              <p className="t-body m-0">
                หมวดหมู่นี้ยังไม่มีสินค้าผูกอยู่ ลบได้อย่างปลอดภัย — การลบย้อนกลับไม่ได้
              </p>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="btn btn-ghost" disabled={pending}>
            {blocked ? 'ปิด' : 'ยกเลิก'}
          </AlertDialogCancel>
          <AlertDialogAction
            className="btn btn-danger-solid"
            onClick={(event) => {
              event.preventDefault()
              void handleDelete()
            }}
            disabled={pending || blocked}
          >
            {pending ? 'กำลังลบ…' : 'ลบหมวดหมู่'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

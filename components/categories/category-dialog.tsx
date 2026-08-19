'use client'

import { useRouter } from 'next/navigation'
import { useState, type ReactNode, type SyntheticEvent } from 'react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { createCategory, updateCategory } from '@/lib/actions/categories'

type Props = {
  /** ไม่ส่ง = โหมดเพิ่มหมวดหมู่ใหม่ */
  category?: { id: string; name: string }
  trigger: ReactNode
}

export function CategoryDialog({ category, trigger }: Props) {
  const router = useRouter()
  const isEdit = category !== undefined

  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  function handleOpenChange(next: boolean) {
    if (next) setFieldErrors({})
    setOpen(next)
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setFieldErrors({})

    const formData = new FormData(event.currentTarget as HTMLFormElement)
    const result = isEdit ? await updateCategory(formData) : await createCategory(formData)

    setPending(false)

    if (!result.ok) {
      setFieldErrors(result.fieldErrors ?? {})
      toast.error(result.error)
      return
    }

    toast.success(result.message)
    setOpen(false)
    router.refresh()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="t-h3">
            {isEdit ? 'แก้ไขหมวดหมู่' : 'เพิ่มหมวดหมู่ใหม่'}
          </DialogTitle>
          <DialogDescription className="t-small">
            ชื่อหมวดหมู่ต้องไม่ซ้ำกับที่มีอยู่ในระบบ
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {isEdit && <input type="hidden" name="id" value={category.id} />}

          <div className="field">
            <label htmlFor="name">
              ชื่อหมวดหมู่ <span className="req">*</span>
            </label>
            <input
              id="name"
              name="name"
              className="input"
              defaultValue={category?.name ?? ''}
              placeholder="เช่น ขนม"
              required
              autoFocus
              aria-invalid={fieldErrors.name !== undefined}
            />
            {fieldErrors.name && <span className="field-hint error">{fieldErrors.name}</span>}
          </div>

          <DialogFooter>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              ยกเลิก
            </button>
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? 'กำลังบันทึก…' : 'บันทึก'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

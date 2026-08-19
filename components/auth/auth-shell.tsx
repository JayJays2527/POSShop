import type { ReactNode } from 'react'
import { IconHome } from '@/components/icons'

type Feature = { title: string; description: string; icon: ReactNode }

type Props = {
  headline: ReactNode
  tagline: string
  features?: Feature[]
  children: ReactNode
}

export function AuthShell({ headline, tagline, features = [], children }: Props) {
  return (
    <div className="auth-shell">
      <div className="auth-visual">
        <div>
          <div className="auth-logo">
            <div className="flex h-10 w-10 items-center justify-center rounded-[11px] border border-white/25 bg-white/15">
              <IconHome className="icon icon-lg text-white" />
            </div>
            <div>
              <div className="text-[19px] font-extrabold text-white">JAY POS</div>
              <div className="text-[10.5px] tracking-[0.08em] text-white/65">
                RETAIL POINT OF SALE
              </div>
            </div>
          </div>

          <p className="auth-quote mt-16">{headline}</p>
          <p className="auth-quote-by">{tagline}</p>

          {features.map((feature) => (
            <div key={feature.title} className="feature-row">
              <div className="f-icon">{feature.icon}</div>
              <div className="f-text">
                <span className="f-title">{feature.title}</span>
                <br />
                {feature.description}
              </div>
            </div>
          ))}
        </div>
        <div className="t-caption relative z-[1] text-white/55">
          © 2569 JAY POS — Internal Retail System
        </div>
      </div>

      <div className="auth-form-side">{children}</div>
    </div>
  )
}

export function AuthBrandMark() {
  return (
    <div className="mb-7 flex items-center gap-[9px]">
      <div className="flex h-[34px] w-[34px] items-center justify-center rounded-[9px] bg-[var(--teal-600)]">
        <IconHome className="icon icon-sm text-white" />
      </div>
      <div className="text-[15px] font-extrabold text-[var(--ink)]">JAY POS</div>
    </div>
  )
}

import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/cn'

/** Monospace block with a language label and a copy button. */
export function CodeBlock({ code, language, className }: { code: string; language?: string; className?: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }
  return (
    <div className={cn('group relative overflow-hidden rounded-md border border-border bg-surface-2/70', className)}>
      <div className="flex items-center justify-between border-b border-border px-4 py-1.5">
        <span className="font-mono text-[11px] text-faint">{language ?? 'text'}</span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1 rounded-xs px-1.5 py-0.5 text-[11px] text-muted transition-colors hover:bg-surface-3 hover:text-text"
          aria-label="Copy code"
        >
          {copied ? <Check className="size-3.5 text-good" /> : <Copy className="size-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed text-text">
        <code>{code}</code>
      </pre>
    </div>
  )
}

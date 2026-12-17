import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/**
 * tailwind-merge only knows Tailwind's default scale, so it would read the custom type tokens from
 * globals.css (text-caption, ...) as colours and drop them next to a text colour. Register them here.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['2xs', 'caption', 'code', 'body-sm', 'title', 'stat', 'page-title'],
      leading: ['display', 'heading'],
      tracking: ['eyebrow', 'overline'],
      radius: ['2xs'],
    },
  },
})

/** Merge class names, letting later Tailwind utilities override earlier ones. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

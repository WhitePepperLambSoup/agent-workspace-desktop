import { defaultSchema } from 'hast-util-sanitize'
import { memo, useEffect, useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import rehypeSanitize from 'rehype-sanitize'
import remarkGfm from 'remark-gfm'

import { classifyExternalUrl, classifyWorkspaceLink, resolveResourceImage, type ResourceCapability } from './resource-policy'
import { HighlightedCode } from './HighlightedCode'
import { MermaidDiagram } from './MermaidDiagram'
import { MESSAGE_DISPLAY_CHARS, normalizeMath, rehypeLongTextInPieces, remarkRawHtmlAsText, streamPieces } from './source'
import { useOptionalI18n } from '../i18n/I18nProvider'

type MathPlugins = typeof import('./math-plugins')

// A formula's edge in the normalized source: an unescaped "$". Escaped ones are money.
const MATH_PATTERN = /(?:^|[^\\])\$/
let mathPlugins: MathPlugins | null = null
let mathPluginsPromise: Promise<MathPlugins> | null = null

export function loadMathPlugins(): Promise<MathPlugins> {
  mathPluginsPromise ??= import('./math-plugins').then((plugins) => {
    mathPlugins = plugins
    return plugins
  })
  return mathPluginsPromise
}

function useMathPlugins(source: string): MathPlugins | null {
  const needsMath = MATH_PATTERN.test(source)
  const [plugins, setPlugins] = useState<MathPlugins | null>(mathPlugins)
  useEffect(() => {
    if (!needsMath || plugins) return
    let active = true
    void loadMathPlugins().then((loaded) => { if (active) setPlugins(loaded) })
    return () => { active = false }
  }, [needsMath, plugins])
  return needsMath ? plugins : null
}

interface SafeMarkdownProps {
  source: string
  resources?: readonly ResourceCapability[]
  onOpenExternal?: (url: string) => void
  /** A link to a file of the open folder (paper.pdf#page=5). */
  onOpenFile?: (path: string, page?: number) => void
  streaming?: boolean
  /** How long the message is, when `source` holds only the start of it. */
  fullLength?: number
}

const schema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    code: [...(defaultSchema.attributes?.code ?? []), ['className', /^language-/]],
    span: [...(defaultSchema.attributes?.span ?? []), ['className', /^katex/]],
  },
}

/**
 * A long plain text shown under white-space: pre-wrap (a source, a log, a check's output), in blocks
 * of a bounded size as a streaming reply is: as one text node its layout memory goes with its lines
 * times its changes of font.
 */
export function TextInPieces({ text }: { text: string }) {
  const pieces = useMemo(() => streamPieces(text), [text])
  return <>{pieces.map((piece, index) => <span key={index} className="text-piece">{piece}</span>)}</>
}

export const SafeMarkdown = memo(function SafeMarkdown({ source, resources = [], onOpenExternal, onOpenFile, streaming = false, fullLength = 0 }: SafeMarkdownProps) {
  const { t } = useOptionalI18n()
  const capabilities = useMemo(() => [...resources], [resources])
  const visibleSource = useMemo(() => source.slice(0, MESSAGE_DISPLAY_CHARS), [source])
  const total = Math.max(fullLength, source.length)
  const truncation = total > visibleSource.length
    ? t(fullLength > source.length ? 'markdown.partial' : 'markdown.truncated', { shown: visibleSource.length.toLocaleString(), total: total.toLocaleString() })
    : null
  const normalized = useMemo(() => (streaming ? '' : normalizeMath(visibleSource)), [streaming, visibleSource])
  const pieces = useMemo(() => (streaming ? streamPieces(visibleSource) : []), [streaming, visibleSource])
  const math = useMathPlugins(normalized)
  if (streaming) {
    return (
      <div className="markdown-body markdown-streaming" aria-live="polite">
        {pieces.map((piece, index) => <div key={index}>{piece}</div>)}
        {truncation ? <p className="markdown-truncation-note" role="status">{truncation}</p> : null}
      </div>
    )
  }
  return (
    <div className="markdown-body">
      <ReactMarkdown
        remarkPlugins={math ? [remarkGfm, math.remarkMath, remarkRawHtmlAsText] : [remarkGfm, remarkRawHtmlAsText]}
        rehypePlugins={math ? [[rehypeSanitize, schema], math.rehypeKatex, rehypeLongTextInPieces] : [[rehypeSanitize, schema], rehypeLongTextInPieces]}
        components={{
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children }) => {
            const match = /language-([A-Za-z0-9_-]+)/.exec(className ?? '')
            if (!match) return <code>{children}</code>
            if (match[1]?.toLowerCase() === 'mermaid') return <MermaidDiagram code={String(children).replace(/\n$/, '')} />
            return <HighlightedCode language={match[1]} code={String(children).replace(/\n$/, '')} />
          },
          a: ({ href, children }) => {
            const url = classifyExternalUrl(href)
            if (!url) {
              const file = onOpenFile ? classifyWorkspaceLink(href) : null
              if (!file || !onOpenFile) return <span>{children}</span>
              const label = file.page ? t('markdown.openFilePage', { path: file.path, page: file.page }) : t('markdown.openFile', { path: file.path })
              return <button type="button" className="markdown-link" aria-label={label} title={label} onClick={() => onOpenFile(file.path, file.page)}>{children}</button>
            }
            const openLabel = t('markdown.openLink', { label: url.label })
            return <button type="button" className="markdown-link" aria-label={openLabel} title={onOpenExternal ? openLabel : t('markdown.externalUnavailable')} disabled={!onOpenExternal} onClick={() => onOpenExternal?.(url.href)}>{children}</button>
          },
          // GFM task-list boxes are read-only; name their state for assistive tech.
          input: ({ type, checked }) => type === 'checkbox'
            ? <input type="checkbox" checked={checked === true} disabled readOnly aria-label={t(checked ? 'markdown.taskDone' : 'markdown.taskOpen')} />
            : null,
          img: ({ src, alt }) => {
            const resolved = resolveResourceImage(src, capabilities)
            if (resolved) {
              return <img src={resolved} alt={alt ?? ''} loading="lazy" />
            }
            return <span className="remote-image-placeholder">{t('markdown.remoteImageUnavailable')}</span>
          },
        }}
      >
        {normalized}
      </ReactMarkdown>
      {truncation ? <p className="markdown-truncation-note" role="status">{truncation}</p> : null}
    </div>
  )
})

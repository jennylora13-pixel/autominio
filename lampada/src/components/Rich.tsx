import { Fragment, type ReactNode } from 'react'
import { parseBlocks } from '../lib/markup'

/** **bold** and *italic* inside a line. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g).map((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) return <b key={i}>{part.slice(2, -2)}</b>
    if (/^\*[^*]+\*$/.test(part)) return <i key={i}>{part.slice(1, -1)}</i>
    return <Fragment key={i}>{part.replace(/^#+\s*/, '')}</Fragment>
  })
}

/** Renders a reply: paragraphs, verses (quotes) and lists. Never injects HTML. */
export default function Rich({ text }: { text: string }) {
  return (
    <>
      {parseBlocks(text).map((b, i) =>
        b.kind === 'quote' ? (
          <blockquote key={i} className="verse">
            {b.lines.map((l, j) => (
              <p key={j}>{inline(l)}</p>
            ))}
          </blockquote>
        ) : b.kind === 'list' ? (
          <ul key={i}>
            {b.items.map((it, j) => (
              <li key={j}>{inline(it)}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{inline(b.text)}</p>
        ),
      )}
    </>
  )
}

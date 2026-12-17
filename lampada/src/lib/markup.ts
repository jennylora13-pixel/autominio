/** Blocks of the light markup used in replies: paragraphs, "> " quotes (verses) and "- " lists. */
export type Block =
  | { kind: 'p'; text: string }
  | { kind: 'quote'; lines: string[] }
  | { kind: 'list'; items: string[] }

export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = []
  for (const chunk of text.split(/\n\s*\n/)) {
    const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean)
    if (!lines.length) continue
    if (lines.every((l) => l.startsWith('>'))) {
      blocks.push({ kind: 'quote', lines: lines.map((l) => l.replace(/^>\s?/, '')) })
    } else if (lines.every((l) => /^[-•*]\s/.test(l))) {
      blocks.push({ kind: 'list', items: lines.map((l) => l.replace(/^[-•*]\s/, '')) })
    } else {
      blocks.push({ kind: 'p', text: lines.join(' ') })
    }
  }
  return blocks
}

/** Plain text, one paragraph per block, for reading aloud, copying and saving. */
export function plainParagraphs(text: string): string[] {
  return parseBlocks(text).flatMap((b) =>
    (b.kind === 'p' ? [b.text] : b.kind === 'quote' ? b.lines : b.items).map((t) =>
      t.replace(/\*\*?([^*]+)\*\*?/g, '$1').replace(/^#+\s*/, ''),
    ),
  )
}

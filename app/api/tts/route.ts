import { NextResponse } from 'next/server'

const MAX_CHUNK_LENGTH = 180
const MAX_TEXT_LENGTH = 500

function splitIntoChunks(text: string, maxLength: number): string[] {
  const words = text.trim().split(/\s+/)
  const chunks: string[] = []
  let current = ''

  for (const word of words) {
    if (word.length > maxLength) {
      if (current) {
        chunks.push(current)
        current = ''
      }
      for (let i = 0; i < word.length; i += maxLength) {
        chunks.push(word.slice(i, i + maxLength))
      }
      continue
    }

    const candidate = current ? `${current} ${word}` : word
    if (candidate.length <= maxLength) {
      current = candidate
    } else {
      if (current) chunks.push(current)
      current = word
    }
  }

  if (current) chunks.push(current)
  return chunks
}

async function fetchChunkMp3(text: string, lang: string): Promise<ArrayBuffer> {
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=${encodeURIComponent(lang)}&client=tw-ob`
  const response = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      Referer: 'https://translate.google.com/',
    },
  })

  if (!response.ok) {
    throw new Error(`TTS upstream error: ${response.status}`)
  }

  return response.arrayBuffer()
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const rawText = (searchParams.get('text') ?? '').trim()
  const lang = (searchParams.get('lang') ?? 'es').trim() || 'es'

  if (!rawText) {
    return NextResponse.json({ error: 'Falta el parámetro text' }, { status: 400 })
  }

  const text = rawText.slice(0, MAX_TEXT_LENGTH)
  const chunks = splitIntoChunks(text, MAX_CHUNK_LENGTH)

  try {
    const buffers = await Promise.all(chunks.map((chunk) => fetchChunkMp3(chunk, lang)))
    const combined = Buffer.concat(buffers.map((buf) => Buffer.from(buf)))
    const audioBody = combined.buffer.slice(
      combined.byteOffset,
      combined.byteOffset + combined.byteLength
    ) as ArrayBuffer

    return new Response(audioBody, {
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(combined.byteLength),
        'Cache-Control': 'public, max-age=86400, s-maxage=86400',
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error generando audio'
    return NextResponse.json({ error: message }, { status: 502 })
  }
}

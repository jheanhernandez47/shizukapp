'use client'

import { useEffect } from 'react'

export function ChunkLoadErrorHandler() {
  useEffect(() => {
    const handleChunkFailure = (message?: string) => {
      if (!message) return
      const isChunkError =
        message.includes('ChunkLoadError') ||
        message.includes('Loading chunk') ||
        message.includes('Failed to fetch dynamically imported module')

      if (isChunkError && !sessionStorage.getItem('shizuka-chunk-reload')) {
        sessionStorage.setItem('shizuka-chunk-reload', '1')
        window.location.reload()
      }
    }

    const onError = (event: ErrorEvent) => handleChunkFailure(event.message)
    const onRejection = (event: PromiseRejectionEvent) =>
      handleChunkFailure(String(event.reason?.message ?? event.reason ?? ''))

    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onRejection)
    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
    }
  }, [])

  return null
}

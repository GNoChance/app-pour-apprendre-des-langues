export type SaveResult = 'shared' | 'downloaded' | 'cancelled'

/** Sauvegarde un fichier JSON : feuille de partage iOS si possible, sinon téléchargement. */
export async function saveBackup(json: string, filename: string): Promise<SaveResult> {
  const file = new File([json], filename, { type: 'application/json' })
  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename })
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled'
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
  return 'downloaded'
}

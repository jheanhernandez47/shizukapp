export interface Phrase {
  id: string
  text: string
  category: string
  isDefault: boolean
}

export const PHRASE_CARD_STYLE =
  'bg-pink-100 dark:bg-pink-900/30 border-pink-200 dark:border-pink-800'

export const DEFAULT_PHRASES: Phrase[] = [
  { id: 'd1', text: 'Hola...', category: 'saludos', isDefault: true },
  { id: 'd2', text: 'Buenos días.', category: 'saludos', isDefault: true },
  { id: 'd3', text: '¿Cómo estás?', category: 'saludos', isDefault: true },
  { id: 'd4', text: 'Mucho gusto.', category: 'saludos', isDefault: true },
  { id: 'd5', text: 'Hasta luego.', category: 'saludos', isDefault: true },
]

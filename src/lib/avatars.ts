export type Avatar = { id: string; emoji: string; label: string }

/** 12 avatars prédéfinis (les mêmes ids que le serveur : a01…a12). */
export const AVATARS: Avatar[] = [
  { id: 'a01', emoji: '🚀', label: 'Fusée' },
  { id: 'a02', emoji: '🛰️', label: 'Satellite' },
  { id: 'a03', emoji: '🪐', label: 'Planète' },
  { id: 'a04', emoji: '🦊', label: 'Renard' },
  { id: 'a05', emoji: '🐙', label: 'Pieuvre' },
  { id: 'a06', emoji: '🦉', label: 'Hibou' },
  { id: 'a07', emoji: '🐉', label: 'Dragon' },
  { id: 'a08', emoji: '🎧', label: 'Casque' },
  { id: 'a09', emoji: '🧭', label: 'Boussole' },
  { id: 'a10', emoji: '🗺️', label: 'Carte' },
  { id: 'a11', emoji: '⚡', label: 'Éclair' },
  { id: 'a12', emoji: '🌙', label: 'Lune' },
]

export const avatarOf = (id: string): Avatar => AVATARS.find((a) => a.id === id) ?? AVATARS[0]

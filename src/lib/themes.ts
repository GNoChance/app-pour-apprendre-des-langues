/** 6 thèmes × 3 variantes. Une variante = un jeu de variables CSS posées sur <html> (voir theme.css pour les dérivées). */
export interface ThemeVars {
  bg: string; 'bg-glow': string; 'panel-a': string; 'panel-b': string; line: string
  text: string; title: string; muted: string; c: string; c2: string; ok: string; err: string; hi: string
  'font-ui': string; 'font-mono': string
  bevel: string; radius: string; glow: string; dots: string; mark: string; tt: string; ls: string; tglow: string
}
export interface ThemeDef { id: string; group: string; name: string; vars: ThemeVars }

const RAJ = "'Rajdhani', 'Segoe UI', system-ui, sans-serif"
const JB = "'JetBrains Mono', ui-monospace, Consolas, monospace"
const ZEN = "'Zen Maru Gothic', 'Segoe UI', system-ui, sans-serif"
const MIN = "'Shippori Mincho', Georgia, serif"
const LORA = "'Lora', Georgia, serif"
const PLAY = "'Playfair Display', Georgia, serif"
const NUN = "'Nunito', 'Segoe UI', system-ui, sans-serif"
const PIX = "'Pixelify Sans', 'Courier New', monospace"

const HOLO: ThemeVars = {
  bg: '#020509', 'bg-glow': '#0c3247', 'panel-a': '#0b2a3a', 'panel-b': '#04111a', line: '#4fd8ff55',
  text: '#cfefff', title: '#eafaff', muted: '#7fb3c7', c: '#4fd8ff', c2: '#ffb547', ok: '#4ade80', err: '#f87171', hi: '#ffffff',
  'font-ui': RAJ, 'font-mono': JB,
  bevel: '14px', radius: '0px', glow: '27%', dots: '13%', mark: "'◢ '", tt: 'uppercase', ls: '0.12em', tglow: '0 0 12px color-mix(in srgb, var(--c) 67%, transparent)',
}
const v = (o: Partial<ThemeVars>): ThemeVars => ({ ...HOLO, ...o })
const SOFT = { bevel: '0px', tt: 'none', ls: '0.03em', tglow: 'none', dots: '0%' }

export const THEMES: ThemeDef[] = [
  // Futuriste holographique
  { id: 'holo-cyan', group: 'Futuriste holographique', name: 'Cyan HoloHQ', vars: HOLO },
  { id: 'holo-ambre', group: 'Futuriste holographique', name: 'Ambre', vars: v({ bg: '#060402', 'bg-glow': '#3a2608', 'panel-a': '#2e1c08', 'panel-b': '#140b03', line: '#ffb54755', text: '#ffe8c7', title: '#fff4e0', muted: '#c9a374', c: '#ffb547', c2: '#4fd8ff' }) },
  { id: 'holo-violet', group: 'Futuriste holographique', name: 'Violet néon', vars: v({ bg: '#05020c', 'bg-glow': '#2a1050', 'panel-a': '#1f0f3d', 'panel-b': '#0c0618', line: '#b98cff55', text: '#eadcff', title: '#f6efff', muted: '#a994d4', c: '#b98cff', c2: '#ff6ec7' }) },
  // Japon
  { id: 'jp-sakura', group: 'Japon', name: 'Sakura de nuit', vars: v({ ...SOFT, bg: '#0b0716', 'bg-glow': '#2b1740', 'panel-a': '#221436', 'panel-b': '#120a20', line: '#ff9ec455', text: '#fbe9f1', title: '#fff5f9', muted: '#c4a3b6', c: '#ff9ec4', c2: '#ffd166', 'font-ui': ZEN, radius: '14px', glow: '12%', dots: '8%', mark: "'❀ '" }) },
  { id: 'jp-washi', group: 'Japon', name: 'Washi & vermillon', vars: v({ ...SOFT, bg: '#f4ecdc', 'bg-glow': '#fffaf0', 'panel-a': '#fffaf0', 'panel-b': '#efe4cc', line: '#b2342f66', text: '#2b2118', title: '#1a120a', muted: '#6b5a47', c: '#b2342f', c2: '#1f4e79', ok: '#1f6b33', err: '#b00020', hi: '#1a120a', 'font-ui': MIN, radius: '4px', glow: '8%', mark: "'◯ '" }) },
  { id: 'jp-neon', group: 'Japon', name: 'Tokyo néon', vars: v({ bg: '#07050d', 'bg-glow': '#2a0f3a', 'panel-a': '#1b0c2b', 'panel-b': '#0a0614', line: '#ff2d9566', text: '#f1e6ff', title: '#ffffff', muted: '#b79bd0', c: '#ff2d95', c2: '#19e6ff', ok: '#3dff9a', err: '#ff7b7b', 'font-ui': ZEN, bevel: '8px', ls: '0.08em', mark: "'◆ '", glow: '40%' }) },
  // Italie
  { id: 'it-trattoria', group: 'Italie', name: 'Trattoria', vars: v({ ...SOFT, bg: '#f7efe0', 'bg-glow': '#fffaf0', 'panel-a': '#fffaf0', 'panel-b': '#f2e6cf', line: '#b8402f66', text: '#3a2a1e', title: '#24160c', muted: '#7a5f48', c: '#a93a29', c2: '#27704a', ok: '#27704a', err: '#a8071a', hi: '#24160c', 'font-ui': LORA, 'font-mono': PLAY, radius: '6px', glow: '8%', mark: "'✦ '" }) },
  { id: 'it-amalfi', group: 'Italie', name: 'Amalfi', vars: v({ ...SOFT, bg: '#eaf6fb', 'bg-glow': '#ffffff', 'panel-a': '#ffffff', 'panel-b': '#dff0f8', line: '#1e78a866', text: '#17384a', title: '#0b2433', muted: '#4f6f82', c: '#17688f', c2: '#a66a00', ok: '#1f7a4d', err: '#b3261e', hi: '#0b2433', 'font-ui': LORA, 'font-mono': PLAY, radius: '12px', glow: '8%', mark: "'🍋 '" }) },
  { id: 'it-opera', group: 'Italie', name: 'Opéra', vars: v({ bg: '#12060a', 'bg-glow': '#3a0f1c', 'panel-a': '#2a0c16', 'panel-b': '#160509', line: '#d4af3766', text: '#f6e7d0', title: '#fff4dc', muted: '#c9a98c', c: '#d4af37', c2: '#e8718a', ok: '#6fcf97', err: '#ff7b7b', 'font-ui': LORA, 'font-mono': PLAY, bevel: '10px', radius: '4px', tt: 'none', ls: '0.06em', glow: '15%', dots: '0%', mark: "'♦ '" }) },
  // Jeu vidéo
  { id: 'gm-arcade', group: 'Jeu vidéo', name: 'Arcade', vars: v({ bg: '#000000', 'bg-glow': '#1a0033', 'panel-a': '#12002a', 'panel-b': '#07000f', line: '#00ff9f77', text: '#e6fff5', title: '#ffffff', muted: '#8fe3c0', c: '#00ff9f', c2: '#ff3df0', ok: '#00ff9f', err: '#ff5470', 'font-ui': PIX, 'font-mono': PIX, bevel: '0px', ls: '0.08em', glow: '40%', dots: '0%', mark: "'▶ '" }) },
  { id: 'gm-gameboy', group: 'Jeu vidéo', name: 'Game Boy', vars: v({ bg: '#0f380f', 'bg-glow': '#306230', 'panel-a': '#306230', 'panel-b': '#0f380f', line: '#9bbc0f88', text: '#d4e8a0', title: '#e8fbc0', muted: '#a9c35a', c: '#b5d33a', c2: '#e0f8cf', ok: '#b5d33a', err: '#f0a48a', hi: '#e8fbc0', 'font-ui': PIX, 'font-mono': PIX, bevel: '0px', ls: '0.06em', glow: '0%', dots: '0%', tglow: 'none', mark: "'■ '" }) },
  { id: 'gm-donjon', group: 'Jeu vidéo', name: 'Donjon', vars: v({ bg: '#120d1a', 'bg-glow': '#3b2a1a', 'panel-a': '#2a1e12', 'panel-b': '#150f08', line: '#ff8a3d66', text: '#f3e3c8', title: '#fff1d6', muted: '#c0a27f', c: '#ff8a3d', c2: '#6ee7b7', ok: '#6ee7b7', err: '#ff7b7b', 'font-ui': PIX, 'font-mono': PIX, bevel: '6px', ls: '0.06em', glow: '20%', dots: '0%', mark: "'▪ '" }) },
  // Papier / carnet de voyage
  { id: 'pp-carnet', group: 'Papier (clair)', name: 'Carnet', vars: v({ ...SOFT, bg: '#f3ead7', 'bg-glow': '#fbf5e6', 'panel-a': '#fdf8ea', 'panel-b': '#efe3c8', line: '#2b4c7e66', text: '#2a2f3a', title: '#141a26', muted: '#5f6677', c: '#2b4c7e', c2: '#b5532a', ok: '#26683f', err: '#b3261e', hi: '#141a26', 'font-ui': LORA, radius: '3px', glow: '6%', mark: "'✎ '" }) },
  { id: 'pp-postale', group: 'Papier (clair)', name: 'Carte postale', vars: v({ ...SOFT, bg: '#fbfaf7', 'bg-glow': '#ffffff', 'panel-a': '#ffffff', 'panel-b': '#f1efe8', line: '#c8372d66', text: '#2c2c2c', title: '#111111', muted: '#666666', c: '#c8372d', c2: '#1d5fa3', ok: '#1f7a4d', err: '#b3261e', hi: '#111111', 'font-ui': NUN, radius: '8px', glow: '6%', mark: "'✉ '" }) },
  { id: 'pp-kraft', group: 'Papier (clair)', name: 'Kraft', vars: v({ ...SOFT, bg: '#d8c3a0', 'bg-glow': '#e8d6b6', 'panel-a': '#e8d6b6', 'panel-b': '#cdb48d', line: '#5a3b1e66', text: '#2e1d0e', title: '#1a0f05', muted: '#52391f', c: '#5e3517', c2: '#7a1f1f', ok: '#1d5227', err: '#8a1111', hi: '#1a0f05', 'font-ui': LORA, radius: '2px', glow: '6%', mark: "'✂ '" }) },
  // Océan
  { id: 'oc-lagon', group: 'Océan', name: 'Lagon', vars: v({ ...SOFT, bg: '#021a1f', 'bg-glow': '#0a4d55', 'panel-a': '#0a3a42', 'panel-b': '#03181d', line: '#3fe0d066', text: '#d2f7f3', title: '#effffd', muted: '#82c4be', c: '#3fe0d0', c2: '#ffd166', 'font-ui': NUN, radius: '14px', glow: '20%', dots: '8%', mark: "'≈ '" }) },
  { id: 'oc-abysses', group: 'Océan', name: 'Abysses', vars: v({ bg: '#02061a', 'bg-glow': '#0b1f5c', 'panel-a': '#0a1a4a', 'panel-b': '#030a24', line: '#5b8cff66', text: '#d6e2ff', title: '#f0f5ff', muted: '#8ea6e0', c: '#7aa2ff', c2: '#7cfce0', 'font-ui': NUN, bevel: '12px', radius: '10px', tt: 'none', ls: '0.06em', glow: '30%', mark: "'◌ '" }) },
  { id: 'oc-plage', group: 'Océan', name: 'Plage', vars: v({ ...SOFT, bg: '#f8f1e0', 'bg-glow': '#fffaf0', 'panel-a': '#fffdf6', 'panel-b': '#f1e6cc', line: '#0b7a9a66', text: '#1e3a44', title: '#0d2630', muted: '#4a636c', c: '#096a87', c2: '#d9531e', ok: '#176a41', err: '#b3261e', hi: '#0d2630', 'font-ui': NUN, radius: '14px', glow: '6%', mark: "'☼ '" }) },
]

export const DEFAULT_THEME = 'holo-cyan'
export const themeById = (id: string | null | undefined): ThemeDef => THEMES.find((t) => t.id === id) ?? THEMES[0]

/** Pose les variables sur <html> et la couleur de la barre du navigateur. */
export function applyTheme(id: string | null | undefined, root: HTMLElement = document.documentElement): ThemeDef {
  const t = themeById(id)
  for (const [k, val] of Object.entries(t.vars)) root.style.setProperty(`--${k}`, val)
  root.dataset.theme = t.id
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.vars.bg)
  try { localStorage.setItem('theme', t.id) } catch { /* stockage indisponible */ }
  return t
}

/** Rapport de contraste WCAG entre deux couleurs #rrggbb. */
export function contrast(a: string, b: string): number {
  const lum = (h: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [x, y] = [lum(a), lum(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

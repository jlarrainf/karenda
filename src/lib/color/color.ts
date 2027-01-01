export interface ColorOption {
  name: string
  value: string
}

export const NEUTRAL_ITEM_COLOR = '#5E6B65'

export const ITEM_COLOR_OPTIONS: ColorOption[] = [
  { name: 'Petróleo', value: '#2F625A' },
  { name: 'Verde', value: '#3B8650' },
  { name: 'Oliva', value: '#76801F' },
  { name: 'Mostaza', value: '#B27C10' },
  { name: 'Naranja', value: '#C76A2B' },
  { name: 'Frambuesa', value: '#BC3F55' },
  { name: 'Magenta', value: '#AE4687' },
  { name: 'Violeta', value: '#7B53B8' },
  { name: 'Índigo', value: '#4D62C6' },
  { name: 'Azul', value: '#2B76B9' },
  { name: 'Turquesa', value: '#1C8B99' },
  { name: 'Gris', value: NEUTRAL_ITEM_COLOR },
]

function parseHexColor(value: string): [number, number, number] | null {
  const match = /^#([0-9A-Fa-f]{6})$/.exec(value)

  if (!match) return null

  return [0, 2, 4].map((offset) =>
    Number.parseInt(match[1].slice(offset, offset + 2), 16),
  ) as [number, number, number]
}

function toHexColor(channels: [number, number, number]): string {
  return `#${channels
    .map((channel) => Math.round(channel).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`
}

/** Mixes a color with white so any user color stays readable behind dark text. */
export function getColorTint(color: string, strength = 0.14): string {
  const channels = parseHexColor(color) ?? parseHexColor(NEUTRAL_ITEM_COLOR)!

  return toHexColor(
    channels.map((channel) => channel * strength + 255 * (1 - strength)) as [
      number,
      number,
      number,
    ],
  )
}

export function getReadableTextColor(backgroundColor: string): string {
  const channels = parseHexColor(backgroundColor)

  if (!channels) return '#FFFFFF'

  const luminance = channels
    .map((channel) => channel / 255)
    .reduce(
      (total, channel, index) =>
        total +
        (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4) *
          [0.2126, 0.7152, 0.0722][index],
      0,
    )
  const whiteContrast = 1.05 / (luminance + 0.05)

  return whiteContrast >= 3.6 ? '#FFFFFF' : '#14231F'
}

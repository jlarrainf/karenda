import { describe, expect, it } from 'vitest'
import {
  getColorTint,
  getReadableTextColor,
  ITEM_COLOR_OPTIONS,
} from './color.ts'

describe('color utilities', () => {
  it('mixes a color with white and falls back to the neutral color', () => {
    expect(getColorTint('#000000', 0.5)).toBe('#808080')
    expect(getColorTint('not-a-color', 1)).toBe('#5E6B65')
  })

  it('chooses a readable text color for dark, light and invalid backgrounds', () => {
    expect(getReadableTextColor('#2F625A')).toBe('#FFFFFF')
    expect(getReadableTextColor('#F4D35E')).toBe('#14231F')
    expect(getReadableTextColor('invalid')).toBe('#FFFFFF')
  })

  it('offers unique named colors that are valid for the catalog', () => {
    const values = ITEM_COLOR_OPTIONS.map((option) => option.value)

    expect(new Set(values).size).toBe(values.length)
    expect(values.every((value) => /^#[0-9A-F]{6}$/.test(value))).toBe(true)
  })
})

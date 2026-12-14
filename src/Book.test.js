// The colours of covers drawn for books without a picture (Book.jsx): the title and author must
// be readable on every one. The author line is small, so the bar is 4.5 to 1 (WCAG AA).
import { describe, expect, it } from 'vitest';
import { PALETTE } from './Book.jsx';

const channel = (v) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('drawn cover colours', () => {
  it.each(PALETTE)('%s with %s text is readable', (background, text) => {
    expect(contrast(background, text)).toBeGreaterThanOrEqual(4.5);
  });
});

// A small categorical palette for distinguishing people in multi-user charts. The rest of the
// UI is deliberately restricted to black/white/gray plus a sparing red/yellow/green - charts are
// the one place the product brief explicitly allows more color, since multiple people need
// visually distinct lines.
const CHART_PALETTE = [
  '#4C6EF5', // blue
  '#F76707', // orange
  '#12B886', // teal
  '#BE4BDB', // purple
  '#E64980', // pink
  '#82C91E', // lime
  '#15AABF', // cyan
  '#FA5252', // coral
];

/** Deterministic, not random - the same user gets the same line color every time they're shown. */
export function colorForUser(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % CHART_PALETTE.length;
  return CHART_PALETTE[index]!;
}

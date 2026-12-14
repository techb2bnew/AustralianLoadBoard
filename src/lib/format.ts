export const ago = (iso: string) => {
  const h = (Date.now() - new Date(iso).getTime()) / 36e5
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min ago`
  if (h < 24) return `${Math.round(h)} h ago`
  return `${Math.round(h / 24)} d ago`
}
export const money = (n: number, type: string) => (type === 'per litre' ? `$${n.toFixed(2)}` : n < 10 ? `$${n.toFixed(2)}` : `$${n.toLocaleString('en-AU')}`) + ` ${type}`
export const dt = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' }) : '—')
export const d = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-AU', { dateStyle: 'medium' }) : '—')

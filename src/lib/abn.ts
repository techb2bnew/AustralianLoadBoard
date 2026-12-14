// ABN checksum: subtract 1 from first digit, apply weights, sum must be divisible by 89.
const WEIGHTS = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19]

export function abnChecksumValid(input: string): boolean {
  const d = input.replace(/\s/g, '')
  if (!/^\d{11}$/.test(d)) return false
  const digits = d.split('').map(Number)
  digits[0] -= 1
  const sum = digits.reduce((s, n, i) => s + n * WEIGHTS[i], 0)
  return sum % 89 === 0
}

/** When the switch is OFF any 11-digit number passes (staff still approve manually). */
export function validateAbn(input: string, checkEnabled: boolean): boolean {
  const d = input.replace(/\s/g, '')
  if (!/^\d{11}$/.test(d)) return false
  return checkEnabled ? abnChecksumValid(d) : true
}

export const formatAbn = (a: string) => a.replace(/\s/g, '').replace(/^(\d{2})(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3 $4')

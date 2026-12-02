// Minimal base58 codec for Solana pubkeys — no dependency needed server-side.

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"

export function b58encode(bytes: Uint8Array): string {
  const digits = [0]
  for (const byte of bytes) {
    let carry = byte
    for (let i = 0; i < digits.length; i++) {
      carry += digits[i] << 8
      digits[i] = carry % 58
      carry = (carry / 58) | 0
    }
    while (carry) {
      digits.push(carry % 58)
      carry = (carry / 58) | 0
    }
  }
  let out = ""
  for (const byte of bytes) {
    if (byte === 0) out += "1"
    else break
  }
  return out + digits.reverse().map((d) => ALPHABET[d]).join("")
}

const WALLET_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

/** Cheap syntactic check for a Solana address (base58, 32-44 chars). */
export function isSolanaAddress(input: string): boolean {
  return WALLET_RE.test(input)
}

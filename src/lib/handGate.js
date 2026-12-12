export const MIN_RECORDING_HANDS = 1
export const MAX_RECORDING_HANDS = 2
export const MAX_DETECTABLE_HANDS = 4

export function getHandGate(handCount) {
  const count = Math.max(0, Number.isFinite(handCount) ? Math.trunc(handCount) : 0)

  if (count < MIN_RECORDING_HANDS) {
    return {
      ready: false,
      reason: 'missing',
      message: 'No hands detected — show one or two hands before recording.',
    }
  }

  if (count > MAX_RECORDING_HANDS) {
    return {
      ready: false,
      reason: 'too-many',
      message: `${count} hands detected — only one signer should be in the frame.`,
    }
  }

  return {
    ready: true,
    reason: 'ready',
    message: `${count} hand${count === 1 ? '' : 's'} tracked — ready to record.`,
  }
}

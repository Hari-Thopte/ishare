// Pre-bundled baseline reference recordings for core ISL signs
// This provides zero-setup recognition coach testing out of the box.

function createHandPoints(wristX, wristY) {
  // Standard 21 MediaPipe hand points relative to wrist
  return [
    [wristX, wristY, 0], // 0: wrist
    [wristX - 0.02, wristY - 0.02, 0], // 1: thumb CMC
    [wristX - 0.035, wristY - 0.04, 0], // 2: thumb MCP
    [wristX - 0.045, wristY - 0.055, 0], // 3: thumb IP
    [wristX - 0.055, wristY - 0.065, 0], // 4: thumb tip
    [wristX - 0.015, wristY - 0.05, 0], // 5: index MCP
    [wristX - 0.018, wristY - 0.08, 0], // 6: index PIP
    [wristX - 0.02, wristY - 0.11, 0], // 7: index DIP
    [wristX - 0.022, wristY - 0.13, 0], // 8: index tip
    [wristX, wristY - 0.052, 0], // 9: middle MCP
    [wristX, wristY - 0.085, 0], // 10: middle PIP
    [wristX, wristY - 0.115, 0], // 11: middle DIP
    [wristX, wristY - 0.14, 0], // 12: middle tip
    [wristX + 0.015, wristY - 0.05, 0], // 13: ring MCP
    [wristX + 0.018, wristY - 0.08, 0], // 14: ring PIP
    [wristX + 0.02, wristY - 0.11, 0], // 15: ring DIP
    [wristX + 0.022, wristY - 0.13, 0], // 16: ring tip
    [wristX + 0.03, wristY - 0.045, 0], // 17: pinky MCP
    [wristX + 0.035, wristY - 0.07, 0], // 18: pinky PIP
    [wristX + 0.04, wristY - 0.095, 0], // 19: pinky DIP
    [wristX + 0.045, wristY - 0.115, 0], // 20: pinky tip
  ]
}

function generateSequence(wristStartX, wristStartY, wristEndX, wristEndY, twoHanded = false) {
  const frameCount = 18
  return Array.from({ length: frameCount }, (_, i) => {
    const alpha = i / (frameCount - 1)
    const x = wristStartX + (wristEndX - wristStartX) * alpha
    const y = wristStartY + (wristEndY - wristStartY) * alpha

    const hands = [
      {
        label: 'Right',
        points: createHandPoints(x, y),
      },
    ]

    if (twoHanded) {
      const leftX = 1 - x
      hands.push({
        label: 'Left',
        points: createHandPoints(leftX, y),
      })
    }

    return {
      hands,
      face: [],
      pose: [
        [0.5, 0.2, 0], // nose
        [0.4, 0.4, 0], // left shoulder
        [0.6, 0.4, 0], // right shoulder
      ],
    }
  })
}

export const bundledSignTemplates = Object.freeze({
  Hello: [generateSequence(0.55, 0.45, 0.65, 0.35, false)],
  'Good morning': [generateSequence(0.5, 0.5, 0.65, 0.38, false)],
  'Thank you': [generateSequence(0.52, 0.38, 0.52, 0.55, false)],
  Food: [generateSequence(0.5, 0.55, 0.5, 0.42, false)],
  Water: [generateSequence(0.52, 0.5, 0.52, 0.4, false)],
  Help: [generateSequence(0.45, 0.55, 0.5, 0.48, true)],
  Please: [generateSequence(0.48, 0.5, 0.52, 0.5, false)],
  Where: [generateSequence(0.42, 0.5, 0.58, 0.5, true)],
  What: [generateSequence(0.45, 0.52, 0.55, 0.52, true)],
})

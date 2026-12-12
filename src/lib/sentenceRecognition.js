import { compareAgainstReferences } from './signRecognition.js'

export function evaluateSentenceSequence(expectedTokens, frames, templates) {
  if (!Array.isArray(expectedTokens) || expectedTokens.length === 0) {
    return { valid: false, message: 'No expected signs provided.' }
  }
  if (!Array.isArray(frames) || frames.length < 15) {
    return { valid: false, message: 'Sequence is too short to evaluate multiple signs.' }
  }

  // Segment frames into candidate chunks proportional to expected token count
  const tokenCount = expectedTokens.length
  const segmentLength = Math.floor(frames.length / tokenCount)

  const tokenResults = expectedTokens.map((token, index) => {
    const start = index * segmentLength
    const end = index === tokenCount - 1 ? frames.length : (index + 1) * segmentLength
    const chunk = frames.slice(start, end)
    const references = templates?.[token] || []

    if (!references.length) {
      return {
        term: token,
        matched: true, // Graceful fallback if no explicit reference exists yet
        score: 75,
        referenceAvailable: false,
      }
    }

    const comparison = compareAgainstReferences(references, chunk)
    return {
      term: token,
      matched: Boolean(comparison.correct),
      score: comparison.score || 0,
      referenceAvailable: true,
      quality: comparison.quality,
    }
  })

  const matchedCount = tokenResults.filter((t) => t.matched).length
  const allCompleted = matchedCount === tokenCount
  const overallScore = Math.round(tokenResults.reduce((sum, t) => sum + t.score, 0) / tokenCount)

  return {
    valid: true,
    expectedTokens,
    tokenResults,
    matchedCount,
    totalTokens: tokenCount,
    allCompleted,
    overallScore,
    activeTokenIndex: allCompleted ? tokenCount - 1 : matchedCount,
  }
}

import { sentenceBanks } from './sentences.js'
import { getSignReference, islrtcDictionaryUrl } from './signReferences.js'

export const ISL_QUESTION_TYPES = Object.freeze({
  ISL_TO_MEANING: 'ISL_TO_MEANING',
  MEANING_TO_ISL: 'MEANING_TO_ISL',
  ISL_KNOWLEDGE: 'ISL_KNOWLEDGE',
  ISL_APPLICATION: 'ISL_APPLICATION',
})

const questionOrder = Object.freeze(Object.values(ISL_QUESTION_TYPES))

export const islSignProfiles = Object.freeze({
  Hello: profile('One hand', 'Beside the face', 'Side-to-side wave', 'Open palm facing outward'),
  'Good morning': profile('One hand', 'Above the shoulder', 'Upward lift', 'Gathered fingertips facing forward'),
  'Thank you': profile('One hand', 'Near the mouth or chin', 'Outward from the chin', 'Flat palm facing outward'),
  Goodbye: profile('One hand', 'Beside the face', 'Side-to-side wave', 'Open palm facing outward'),
  Water: profile('One hand', 'Near the mouth or chin', 'Short repeated tap', 'Curved hand angled inward'),
  Food: profile(
    'One hand',
    'Near the mouth or chin',
    'Upward movement to the lips with a brief hold',
    'Gathered fingertips pointing upward',
  ),
  Help: profile('Two hands', 'Hands stacked', 'Both hands lift together', 'Dominant hand above an open support palm'),
  Please: profile('Two hands', 'At the centre of the body', 'Palms move together', 'Flat palms facing each other'),
  Mother: profile('One hand', 'Near the temple', 'Short repeated tap', 'Flat hand angled toward the head'),
  Father: profile('One hand', 'Near the temple', 'Short repeated tap', 'Index handshape angled toward the face'),
  Friend: profile('Two hands', 'At the centre of the body', 'Hands link together', 'Gathered hands facing each other'),
  Teacher: profile('Two hands', 'Hands apart', 'Both hands move outward', 'Gathered hands facing forward'),
  One: profile('One hand', 'At the centre of the body', 'Held still', 'Index finger upright'),
  Two: profile('One hand', 'At the centre of the body', 'Held still', 'Two fingers upright'),
  Five: profile('One hand', 'At the centre of the body', 'Held still', 'Open palm facing forward'),
  Ten: profile('One hand', 'At the centre of the body', 'Held still', 'Pinched handshape facing forward'),
  Doctor: profile('One hand', 'At the upper chest', 'Short repeated tap', 'Flat hand toward the chest'),
  Pain: profile('One hand', 'Near the lower torso', 'Movement toward the body', 'Index handshape toward the affected area'),
  Medicine: profile('One hand', 'At the centre of the body', 'Wrist rotation', 'Pinched handshape turned at the wrist'),
  Emergency: profile('Two hands', 'Hands stacked', 'Repeated downward tap', 'Dominant hand above an open support palm'),
  What: profile('One hand', 'At the centre of the body', 'Wrist rotation', 'Open palm turning upward'),
  Where: profile('Two hands', 'Hands apart', 'Alternating vertical movement', 'Open palms facing forward'),
  Who: profile('One hand', 'Near the mouth or chin', 'Short repeated tap', 'Index handshape angled toward the chin'),
  Why: profile('One hand', 'Beside the face', 'Wrist rotation', 'Open hand angled beside the face'),
  How: profile('Two hands', 'At the centre of the body', 'Wrist rotation', 'Open palms turning at the centre'),
  You: profile('One hand', 'At the centre of the body', 'Outward pointing movement', 'Index finger toward the conversation partner'),
  Great: profile('One hand', 'At the centre of the body', 'Upward lift', 'Thumb handshape facing forward'),
  Night: profile('Two hands', 'Hands stacked', 'Repeated downward tap', 'Flat hands layered at the centre'),
})

const wordPool = Object.keys(islSignProfiles).map((term) => ({ term, ...getSignReference(term) }))
const sentencePool = Object.values(sentenceBanks)
  .flat()
  .map((item) => ({
    ...item,
    resourceUrl: islrtcDictionaryUrl,
    sourceName: 'Indian Sign Language Research and Training Centre dictionary',
    sourceKind: 'official-dictionary-search',
  }))

const handUsageOptions = ['One hand', 'Two hands', 'Alternating hands', 'No hand movement']
const locationOptions = [
  'Beside the face',
  'Above the shoulder',
  'Near the mouth or chin',
  'Near the temple',
  'Hands stacked',
  'At the centre of the body',
  'Hands apart',
  'At the upper chest',
  'Near the lower torso',
]

export function buildAssessmentQuestions(/** @type {any} */ baseLesson, /** @type {any} */ config, /** @type {any} */ targets) {
  if (targets.length !== 4) throw new Error(`${baseLesson.id} level ${config.level} needs four distinct assessment targets.`)
  const contentPool =
    config.contentMode === 'sentences' ? sentencePool.filter((item) => item.signs.length === config.sentenceLength) : wordPool
  const primaryKeys = new Set(targets.map(signKey))
  const takeDistractors = createDistinctPicker(contentPool, primaryKeys, config.level * 7 + baseLesson.order * 13)

  const q1Choices = placeCorrect(targets[0], takeDistractors(3), config.level)
  const q2Choices = placeCorrect(targets[1], takeDistractors(3), config.level + 1)
  const q3Knowledge = buildKnowledgeQuestion(targets[2], config, baseLesson)
  const q4Choices = placeCorrect(targets[3], takeDistractors(3), config.level + 3)

  const questions = [
    makeQuestion(baseLesson, config, 0, ISL_QUESTION_TYPES.ISL_TO_MEANING, targets[0], {
      question:
        config.contentMode === 'sentences'
          ? 'What meaning matches the complete ISL sequence performed by the avatar?'
          : 'What does the ISL sign performed by the avatar mean?',
      options: q1Choices.map((item) => item.term),
      answer: q1Choices.findIndex((item) => signKey(item) === signKey(targets[0])),
      showVisualCue: true,
      visualQuestion: true,
    }),
    makeQuestion(baseLesson, config, 1, ISL_QUESTION_TYPES.MEANING_TO_ISL, targets[1], {
      question: `Which avatar option correctly communicates this meaning: ${targets[1].context}?`,
      meaning: targets[1].context,
      options: q2Choices.map((_item, index) => `Sign option ${String.fromCharCode(65 + index)}`),
      signOptions: q2Choices.map(toSignOption),
      answer: q2Choices.findIndex((item) => signKey(item) === signKey(targets[1])),
      showVisualCue: true,
      visualQuestion: true,
    }),
    makeQuestion(baseLesson, config, 2, ISL_QUESTION_TYPES.ISL_KNOWLEDGE, targets[2], {
      ...q3Knowledge,
      showVisualCue: false,
      visualQuestion: false,
    }),
    makeQuestion(baseLesson, config, 3, ISL_QUESTION_TYPES.ISL_APPLICATION, targets[3], {
      question: `In this situation, which ISL sign or sequence should you use: ${targets[3].context}?`,
      scenario: targets[3].context,
      options: q4Choices.map((item) => item.term),
      answer: q4Choices.findIndex((item) => signKey(item) === signKey(targets[3])),
      showVisualCue: false,
      visualQuestion: false,
    }),
  ]

  const validation = validateAssessmentQuestions(questions)
  if (!validation.valid) throw new Error(`${baseLesson.id} level ${config.level}: ${validation.errors.join(' ')}`)
  return questions
}

export function validateAssessmentQuestions(/** @type {any} */ questions) {
  const errors = []
  if (questions.length !== 4) errors.push('Every level must contain exactly four questions.')
  if (questions.map((/** @type {any} */ item) => item.type).join('|') !== questionOrder.join('|'))
    errors.push('Question roles are missing or out of order.')
  const questionIds = questions.map((/** @type {any} */ item) => item.questionId)
  const wording = questions.map((/** @type {any} */ item) => item.question)
  const targets = questions.map((/** @type {any} */ item) => signKey(item.reviewSign))
  const allOptionLabels = questions.flatMap((/** @type {any} */ item) => item.options)
  if (new Set(questionIds).size !== questionIds.length) errors.push('Question identifiers must be unique within a level.')
  if (new Set(wording).size !== wording.length) errors.push('Question wording must be unique within a level.')
  if (new Set(targets).size !== targets.length) errors.push('Assessment target signs must be unique within a level.')
  if (new Set(allOptionLabels).size !== allOptionLabels.length) errors.push('Answer-choice labels must not repeat within a level.')
  for (const question of questions) {
    if (question.options.length !== 4 || new Set(question.options).size !== 4)
      errors.push(`${question.questionId} needs four unique options.`)
    if (question.answer < 0 || question.answer > 3) errors.push(`${question.questionId} has an invalid answer.`)
    if (!question.reference?.resourceUrl || !question.reference?.educatorReviewStatus)
      errors.push(`${question.questionId} needs review metadata.`)
  }
  if (questions.filter((/** @type {any} */ item) => item.visualQuestion).length !== 2)
    errors.push('Every level must contain exactly two avatar-based questions.')
  return { valid: errors.length === 0, errors: [...new Set(errors)] }
}

function makeQuestion(
  /** @type {any} */ baseLesson,
  /** @type {any} */ config,
  /** @type {any} */ index,
  /** @type {any} */ type,
  /** @type {any} */ target,
  /** @type {any} */ details,
) {
  const questionId = `${baseLesson.id}:level:${config.level}:question:${index + 1}`
  const reference = referenceFor(target)
  return {
    questionId,
    type,
    category: index < 2 ? 'ISL_BASED' : 'COMPLEMENTARY',
    promptTerm: target.term,
    promptSigns: target.signs,
    sign: toSignOption(target),
    reviewSign: toSignOption(target),
    prompt: details.question,
    question: `${baseLesson.title} — level ${config.level}, question ${index + 1}: ${details.question}`,
    options: details.options,
    signOptions: details.signOptions,
    answer: details.answer,
    correctAnswer: details.answer,
    correctAnswerLabel: target.term,
    meaning: details.meaning || target.context,
    scenario: details.scenario,
    showVisualCue: details.showVisualCue,
    visualQuestion: details.visualQuestion,
    timeLimitSeconds: config.timeLimitSeconds,
    cueVisibleSeconds: config.cueVisibleSeconds,
    sequenceStepSeconds: config.sequenceStepSeconds,
    reference,
    expertReviewStatus: reference.educatorReviewStatus,
  }
}

function buildKnowledgeQuestion(/** @type {any} */ target, /** @type {any} */ config, /** @type {any} */ baseLesson) {
  if (config.contentMode === 'sentences') {
    if (config.level <= 60) {
      const options = ['Two signs', 'Three signs', 'Four signs', 'Five or more signs']
      return {
        question: `How many individual signs are in the taught sequence “${target.term}”?`,
        options,
        answer: options.indexOf(`${target.signs.length === 4 ? 'Four' : target.signs.length === 3 ? 'Three' : 'Two'} signs`),
      }
    }
    if (config.level <= 80) {
      const inspectedIndex = (config.level + baseLesson.order) % target.signs.length
      const options = ['First position', 'Second position', 'Third position', 'Final position']
      return {
        question: `In “${target.term}”, which sequence position contains the “${target.signs[inspectedIndex]}” sign?`,
        options,
        answer: inspectedIndex === target.signs.length - 1 ? 3 : inspectedIndex,
      }
    }
    const component = target.signs[(config.level + baseLesson.order) % target.signs.length]
    const profileValue = /** @type {Record<string, any>} */ (islSignProfiles)[component]
    const options = placeValue(profileValue.movement, movementOptions(component), config.level)
    return {
      question: `Which movement detail belongs to the “${component}” part of the expert sequence “${target.term}”?`,
      options,
      answer: options.indexOf(profileValue.movement),
    }
  }

  const profileValue = /** @type {Record<string, any>} */ (islSignProfiles)[target.term]
  if (config.level <= 20) {
    const options = placeValue(profileValue.handUsage, handUsageOptions, config.level)
    return {
      question: `According to the taught ISL entry, how many hands are active in “${target.term}”?`,
      options,
      answer: options.indexOf(profileValue.handUsage),
    }
  }
  if (config.level <= 40) {
    const options = placeValue(profileValue.location, locationOptions, config.level)
    return {
      question: `Where is the main signing location for the taught “${target.term}” entry?`,
      options,
      answer: options.indexOf(profileValue.location),
    }
  }
  const focus = config.level % 2 ? 'movement' : 'palmOrientation'
  const value = profileValue[focus]
  const pool = focus === 'movement' ? movementOptions(target.term) : orientationOptions(target.term)
  const options = placeValue(value, pool, config.level)
  return {
    question:
      focus === 'movement'
        ? `Which movement pattern distinguishes the taught “${target.term}” sign?`
        : `Which palm or finger orientation is stored for the taught “${target.term}” sign?`,
    options,
    answer: options.indexOf(value),
  }
}

function createDistinctPicker(/** @type {any} */ pool, /** @type {any} */ reserved, /** @type {any} */ seed) {
  const available = pool.filter((/** @type {any} */ item) => !reserved.has(signKey(item)))
  let cursor = seed % available.length
  return (/** @type {any} */ count) => {
    const picked = []
    while (picked.length < count) {
      const candidate = available[cursor % available.length]
      cursor += 1
      if (!reserved.has(signKey(candidate))) {
        reserved.add(signKey(candidate))
        picked.push(candidate)
      }
    }
    return picked
  }
}

function placeCorrect(/** @type {any} */ correct, /** @type {any} */ distractors, /** @type {any} */ seed) {
  const values = [correct, ...distractors]
  const shift = seed % values.length
  return [...values.slice(shift), ...values.slice(0, shift)]
}

function placeValue(/** @type {any} */ correct, /** @type {any} */ pool, /** @type {any} */ seed) {
  const distractors = [...new Set(pool)].filter((item) => item !== correct).slice(0, 3)
  while (distractors.length < 3) distractors.push(`Alternative ${distractors.length + 1}`)
  return placeCorrect(correct, distractors, seed)
}

function movementOptions(/** @type {any} */ term) {
  return Object.entries(islSignProfiles)
    .filter(([candidate]) => candidate !== term)
    .map(([, value]) => value.movement)
}

function orientationOptions(/** @type {any} */ term) {
  return Object.entries(islSignProfiles)
    .filter(([candidate]) => candidate !== term)
    .map(([, value]) => value.palmOrientation)
}

function referenceFor(/** @type {any} */ target) {
  if (!target.signs)
    return {
      ...getSignReference(target.term),
      educatorReviewStatus: target.educatorReviewStatus || 'pending',
      reviewer: target.reviewer || null,
    }
  return {
    sourceName: target.sourceName || 'Indian Sign Language Research and Training Centre dictionary',
    sourceKind: target.sourceKind || 'official-dictionary-search',
    resourceUrl: target.resourceUrl || islrtcDictionaryUrl,
    educatorReviewStatus: target.educatorReviewStatus || 'pending',
    reviewer: target.reviewer || null,
  }
}

function toSignOption(/** @type {any} */ item) {
  return {
    term: item.term,
    signs: item.signs || [item.term],
    reference: referenceFor(item),
  }
}

function signKey(/** @type {any} */ item) {
  return item?.term || ''
}

function profile(
  /** @type {any} */ handUsage,
  /** @type {any} */ location,
  /** @type {any} */ movement,
  /** @type {any} */ palmOrientation,
) {
  return { handUsage, location, movement, palmOrientation }
}

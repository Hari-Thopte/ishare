import { sentenceBanks } from './sentences.js'
import { islrtcDictionaryUrl, officialSignVideos } from './signReferences.js'

/**
 * @param {string} term
 * @param {string} hindi
 * @param {string} context
 * @param {{ reviewer?: { verified?: boolean } | null, educatorReviewStatus?: string }} [options]
 */
const signWord = (term, hindi, context, { reviewer = null, educatorReviewStatus = reviewer?.verified ? 'approved' : 'pending' } = {}) => ({
  term,
  hindi,
  context,
  resourceUrl: officialSignVideos[term] || islrtcDictionaryUrl,
  sourceName: 'Indian Sign Language Research and Training Centre',
  sourceKind: 'official-dictionary-video',
  educatorReviewStatus,
  reviewer,
})
/**
 * @param {string} term
 * @param {string} hindi
 * @param {string} context
 * @param {{ reviewer?: { verified?: boolean } | null, educatorReviewStatus?: string }} [options]
 */
const sentenceSign = (
  term,
  hindi,
  context,
  { reviewer = null, educatorReviewStatus = reviewer?.verified ? 'approved' : 'pending' } = {},
) => ({
  term,
  hindi,
  context,
  resourceUrl: islrtcDictionaryUrl,
  sourceName: 'Indian Sign Language Research and Training Centre dictionary',
  sourceKind: 'official-dictionary-search',
  educatorReviewStatus,
  reviewer,
})
/**
 * @param {string} promptTerm
 * @param {string[]} options
 */
const signQuiz = (promptTerm, options) => ({
  type: 'sign-recognition',
  promptTerm,
  question: 'Which ISL word matches this movement cue?',
  options,
  answer: options.indexOf(promptTerm),
})

export const lessons = [
  {
    id: 'greetings',
    slug: 'everyday-greetings',
    order: 1,
    title: 'Everyday greetings',
    eyebrow: 'START HERE',
    description: 'Build confidence with friendly signs used at the beginning and end of conversations.',
    level: 'Beginner',
    duration: 8,
    color: '#f6c453',
    sentences: sentenceBanks.greetings,
    sentenceVocabulary: [
      sentenceSign('How', 'कैसे', 'Asking about someone’s condition'),
      sentenceSign('You', 'आप', 'Referring to the conversation partner'),
      sentenceSign('Great', 'बहुत अच्छा', 'Describing something very positively'),
      sentenceSign('Night', 'रात', 'Referring to the evening or nighttime'),
    ],
    words: [
      signWord('Hello', 'नमस्ते', 'Opening a conversation'),
      signWord('Good morning', 'सुप्रभात', 'A morning greeting'),
      signWord('Thank you', 'धन्यवाद', 'Showing appreciation'),
      signWord('Goodbye', 'अलविदा', 'Closing a conversation'),
    ],
    quiz: [
      signQuiz('Hello', ['Good morning', 'Hello', 'Thank you']),
      signQuiz('Good morning', ['Good morning', 'Thank you', 'Goodbye']),
      signQuiz('Thank you', ['Hello', 'Good morning', 'Thank you']),
      signQuiz('Goodbye', ['Thank you', 'Goodbye', 'Good morning']),
    ],
  },
  {
    id: 'needs',
    slug: 'essential-needs',
    order: 2,
    title: 'Essential needs',
    eyebrow: 'DAILY LIFE',
    description: 'Communicate common needs clearly in home, classroom, and public settings.',
    level: 'Beginner',
    duration: 10,
    color: '#b9d8cf',
    sentences: sentenceBanks.needs,
    words: [
      signWord('Water', 'पानी', 'Asking for water'),
      signWord('Food', 'खाना', 'Talking about a meal'),
      signWord('Help', 'मदद', 'Requesting assistance'),
      signWord('Please', 'कृपया', 'Making a polite request'),
    ],
    quiz: [
      signQuiz('Water', ['Food', 'Water', 'Please']),
      signQuiz('Food', ['Help', 'Please', 'Food']),
      signQuiz('Help', ['Water', 'Help', 'Please']),
      signQuiz('Please', ['Please', 'Food', 'Help']),
    ],
  },
  {
    id: 'people',
    slug: 'people-and-family',
    order: 3,
    title: 'People & family',
    eyebrow: 'CONNECTIONS',
    description: 'Introduce people and describe the relationships that matter to you.',
    level: 'Beginner',
    duration: 12,
    color: '#dfc7e8',
    sentences: sentenceBanks.people,
    words: [
      signWord('Mother', 'माँ', 'Talking about family'),
      signWord('Father', 'पिता', 'Talking about family'),
      signWord('Friend', 'दोस्त', 'Introducing a friend'),
      signWord('Teacher', 'शिक्षक', 'Classroom conversation'),
    ],
    quiz: [
      signQuiz('Mother', ['Father', 'Friend', 'Mother']),
      signQuiz('Father', ['Teacher', 'Father', 'Friend']),
      signQuiz('Friend', ['Friend', 'Mother', 'Teacher']),
      signQuiz('Teacher', ['Father', 'Teacher', 'Mother']),
    ],
  },
  {
    id: 'numbers',
    slug: 'numbers-one-to-ten',
    order: 4,
    title: 'Numbers 1–10',
    eyebrow: 'BUILD RANGE',
    description: 'Practise a foundational number set for age, quantity, time, and everyday tasks.',
    level: 'Beginner',
    duration: 15,
    color: '#c7d7f5',
    sentences: sentenceBanks.numbers,
    words: [
      signWord('One', 'एक', 'Counting from one'),
      signWord('Two', 'दो', 'Counting a pair'),
      signWord('Five', 'पाँच', 'Counting a group'),
      signWord('Ten', 'दस', 'Completing the set'),
    ],
    quiz: [
      signQuiz('One', ['Five', 'One', 'Ten']),
      signQuiz('Two', ['Two', 'Ten', 'Five']),
      signQuiz('Five', ['One', 'Two', 'Five']),
      signQuiz('Ten', ['Five', 'Ten', 'Two']),
    ],
  },
  {
    id: 'health',
    slug: 'health-and-safety',
    order: 5,
    title: 'Health & safety',
    eyebrow: 'ESSENTIAL',
    description: 'Learn high-value vocabulary for health, discomfort, and urgent situations.',
    level: 'Elementary',
    duration: 14,
    color: '#f2b9ad',
    sentences: sentenceBanks.health,
    words: [
      signWord('Doctor', 'डॉक्टर', 'Seeking medical care'),
      signWord('Pain', 'दर्द', 'Explaining discomfort'),
      signWord('Medicine', 'दवा', 'Discussing treatment'),
      signWord('Emergency', 'आपातकाल', 'An urgent situation'),
    ],
    quiz: [
      signQuiz('Doctor', ['Medicine', 'Doctor', 'Pain']),
      signQuiz('Pain', ['Pain', 'Emergency', 'Doctor']),
      signQuiz('Medicine', ['Emergency', 'Pain', 'Medicine']),
      signQuiz('Emergency', ['Doctor', 'Emergency', 'Medicine']),
    ],
  },
  {
    id: 'questions',
    slug: 'question-words',
    order: 6,
    title: 'Question words',
    eyebrow: 'CONVERSATION',
    description: 'Move from isolated vocabulary to simple, useful two-way conversations.',
    level: 'Elementary',
    duration: 12,
    color: '#bdd9a7',
    sentences: sentenceBanks.questions,
    words: [
      signWord('What', 'क्या', 'Asking about a thing'),
      signWord('Where', 'कहाँ', 'Asking about a place'),
      signWord('Who', 'कौन', 'Asking about a person'),
      signWord('Why', 'क्यों', 'Asking for a reason'),
    ],
    quiz: [
      signQuiz('What', ['Why', 'What', 'Who']),
      signQuiz('Where', ['Who', 'Why', 'Where']),
      signQuiz('Who', ['Where', 'Who', 'What']),
      signQuiz('Why', ['What', 'Where', 'Why']),
    ],
  },
]

export const publicLesson = (/** @type {any} */ lesson) => {
  const { sentences: _sentences, sentenceVocabulary: _sentenceVocabulary, ...rest } = lesson || {}
  return rest
}

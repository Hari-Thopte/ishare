import { signVisuals } from '../data/signVisuals.js'

const lessonForSign = {
  Hello: ['Everyday greetings', 'everyday-greetings'],
  'Good morning': ['Everyday greetings', 'everyday-greetings'],
  'Thank you': ['Everyday greetings', 'everyday-greetings'],
  Goodbye: ['Everyday greetings', 'everyday-greetings'],
  Water: ['Essential needs', 'essential-needs'],
  Food: ['Essential needs', 'essential-needs'],
  Help: ['Essential needs', 'essential-needs'],
  Please: ['Essential needs', 'essential-needs'],
  Mother: ['People & family', 'people-and-family'],
  Father: ['People & family', 'people-and-family'],
  Friend: ['People & family', 'people-and-family'],
  Teacher: ['People & family', 'people-and-family'],
  One: ['Numbers 1–10', 'numbers-one-to-ten'],
  Two: ['Numbers 1–10', 'numbers-one-to-ten'],
  Five: ['Numbers 1–10', 'numbers-one-to-ten'],
  Ten: ['Numbers 1–10', 'numbers-one-to-ten'],
  Doctor: ['Health & safety', 'health-and-safety'],
  Pain: ['Health & safety', 'health-and-safety'],
  Medicine: ['Health & safety', 'health-and-safety'],
  Emergency: ['Health & safety', 'health-and-safety'],
  What: ['Question words', 'question-words'],
  Where: ['Question words', 'question-words'],
  Who: ['Question words', 'question-words'],
  Why: ['Question words', 'question-words'],
}

const signTerms = Object.keys(lessonForSign).sort((a, b) => b.length - a.length)
const islScopeWords = [
  'isl',
  'indian sign language',
  'sign language',
  'signing',
  'handshape',
  'hand shape',
  'gesture',
  'fingerspell',
  'finger spelling',
  'facial expression',
  'deaf',
  'camera',
  'recognition',
  'reference',
  'lesson',
  'conversation',
  'greeting',
]

export const islQuickPrompts = [
  'How do I sign Good morning?',
  'Practise a short ISL conversation',
  'Why are facial expressions important in ISL?',
  'How does practice sign recognition work?',
]

const normalize = (value) => value.toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ').trim()

function findSignTerm(message) {
  return signTerms.find((term) => {
    const escaped = term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`\\b${escaped}\\b`, 'i').test(message)
  })
}

function signAnswer(term) {
  const visual = signVisuals[term]
  const [lessonTitle, lessonSlug] = lessonForSign[term]
  return {
    answer: `For “${term}”: ${visual.cue}. Watch the complete official demonstration in the lesson before copying it, because hand orientation, movement, placement, and facial expression all carry meaning in ISL.`,
    action: { label: `Open ${lessonTitle}`, to: `/app/lesson/${lessonSlug}` },
    suggestions: ['How should I practise this sign?', 'Why are facial expressions important in ISL?'],
  }
}

export function answerIslQuestion(input) {
  const message = normalize(input || '')
  if (!message) {
    return {
      answer: 'Ask me an Indian Sign Language question, or choose one of the suggestions below.',
      suggestions: islQuickPrompts,
    }
  }

  if (/\b(asl|american sign language|bsl|british sign language)\b/.test(message)) {
    return {
      answer:
        'I can help only with Indian Sign Language (ISL). ASL and BSL are different languages with their own vocabulary and grammar, so I should not substitute their signs for ISL. For ISL, use the official ISLRTC demonstrations linked in this portal.',
      suggestions: ['What is Indian Sign Language?', 'Show me the ISL greeting lesson'],
    }
  }

  if (/\b(what is isl|about isl|indian sign language mean|is isl)\b/.test(message)) {
    return {
      answer:
        'Indian Sign Language (ISL) is a visual language used by Deaf and signing communities in India. Meaning is expressed through handshape, orientation, movement, location, facial expression, and body movement—not by hands alone.',
      suggestions: ['Why are facial expressions important in ISL?', 'How should I start learning ISL?'],
    }
  }

  const mentionedSign = findSignTerm(message)
  const asksForSign = /\b(sign|show|gesture|handshape|hand shape|movement|mean)\b/.test(message)
  const exactVocabulary = mentionedSign && message === mentionedSign.toLowerCase()
  if (mentionedSign && (asksForSign || exactVocabulary)) return signAnswer(mentionedSign)

  if (/\b(conversation|dialogue|talk|role ?play|practi[cs]e.*greeting)\b/.test(message)) {
    return {
      answer:
        'Try this beginner ISL conversation with a partner:\n\n1. Sign “Hello”.\n2. Your partner replies “Good morning”.\n3. Sign “Please” + “Help” or “Water”.\n4. Your partner responds, then you sign “Thank you”.\n5. End with “Goodbye”.\n\nKeep eye contact and use natural facial expressions. Check each sign in its lesson before combining them.',
      action: { label: 'Open Everyday greetings', to: '/app/lesson/everyday-greetings' },
      suggestions: ['How do I sign Thank you?', 'Why are facial expressions important in ISL?'],
    }
  }

  if (/\b(greeting|greetings)\b/.test(message)) {
    return {
      answer:
        'The beginner greeting set teaches Hello, Good morning, Thank you, and Goodbye. Learn each complete sign from its official demonstration, then combine them into a short exchange with natural eye contact and facial expression.',
      action: { label: 'Open Everyday greetings', to: '/app/lesson/everyday-greetings' },
      suggestions: ['Practise a short ISL conversation', 'How do I sign Good morning?'],
    }
  }

  if (/\b(question word|question words|questions in isl)\b/.test(message)) {
    return {
      answer:
        'This course introduces the ISL question signs What, Where, Who, and Why. Facial expression is part of forming a question, so copy the face and body movement in the official demonstration as well as the hands.',
      action: { label: 'Open Question words', to: '/app/lesson/question-words' },
      suggestions: ['Why are facial expressions important in ISL?', 'How should I practise ISL?'],
    }
  }

  if (/\b(face|facial|expression|eyebrow|eye contact|mouth)\b/.test(message)) {
    return {
      answer:
        'Facial expression and body movement are grammatical parts of ISL, not decoration. They can mark questions, emotion, emphasis, and other meaning. Practise them together with the hand movement while watching a qualified signer—not as a separate step.',
      suggestions: ['How do question words work in ISL?', 'How should I practise ISL?'],
    }
  }

  if (/\b(dominant|left handed|right handed|which hand|mirror)\b/.test(message)) {
    return {
      answer:
        'Use your naturally dominant hand consistently for one-handed ISL signs. For two-handed signs, keep the dominant and support-hand roles consistent. Mirroring a video can change perceived handedness, so focus on handshape, orientation, location, and movement together.',
      suggestions: ['How should I practise a new sign?', 'How does practice sign recognition work?'],
    }
  }

  if (/\b(alphabet|finger ?spell|spelling|name sign)\b/.test(message)) {
    return {
      answer:
        'Fingerspelling represents written letters, while an established ISL sign represents a concept directly. Use fingerspelling for names or terms without a known sign, but learn it from an ISL-specific, educator-reviewed source because other sign languages use different alphabets.',
      suggestions: ['What is Indian Sign Language?', 'Where can I find official ISL signs?'],
    }
  }

  if (/\b(camera|recognition|recognizer|reference|identify|score|tracking)\b/.test(message)) {
    return {
      answer:
        'The practice coach privately tracks hand, face, and upper-body landmarks in your browser. It compares your three-second movement with saved ISL references and checks the hidden quiz answer. It is a personalised practice aid, not a universal ISL translator.',
      action: { label: 'Open sign practice', to: '/app/practice' },
      suggestions: ['Why does the coach need a reference?', 'How should I frame my hands for practice?'],
    }
  }

  if (/\b(learn|start|begin|practi[cs]e|improve|remember|difficult)\b/.test(message)) {
    return {
      answer:
        'Start with one short ISL lesson. Watch the official signer, copy the complete movement slowly, then practise from memory. Check handshape, palm orientation, location, movement, and facial expression. Short, frequent sessions are better than one long session.',
      action: { label: 'Open ISL lessons', to: '/app/learn' },
      suggestions: ['Practise a short ISL conversation', 'How does practice sign recognition work?'],
    }
  }

  if (/\b(official|islrtc|dictionary|reliable|source|video)\b/.test(message)) {
    return {
      answer:
        'Use the Indian Sign Language Research and Training Centre (ISLRTC) dictionary and demonstrations as the primary reference. Ishare links each course word to its official demonstration; animated cues are only movement guides.',
      action: { label: 'Browse ISL lessons', to: '/app/learn' },
      suggestions: ['How should I practise a new sign?', 'What is Indian Sign Language?'],
    }
  }

  const inScope = islScopeWords.some((word) => message.includes(word))
  if (!inScope) {
    return {
      answer:
        'I can help only with Indian Sign Language learning, ISL conversations, signs in this course, and practice-coach questions. Please ask an ISL-related doubt.',
      suggestions: islQuickPrompts,
      refused: true,
    }
  }

  return {
    answer:
      'I do not have a verified answer for that ISL doubt in this course yet. Try asking about a taught sign, facial expression, practice technique, conversation, or the recognition coach. For an exact sign, check the official ISLRTC demonstration.',
    suggestions: ['Where can I find official ISL signs?', 'Show me the ISL greeting lesson'],
  }
}

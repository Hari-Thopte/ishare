// @ts-nocheck
import { islGestureDatabase } from './islGestures.js'

// Compatibility view for existing lesson cards. The structured ISL gesture
// database is the single source of truth used by both the UI and the bone engine.
export const signVisuals = Object.freeze(
  Object.fromEntries(
    Object.entries(islGestureDatabase).map(([term, gesture]) => [
      term,
      {
        handShape: gesture.hands.right.shape,
        supportHandShape: gesture.hands.left.active ? gesture.hands.left.shape : '',
        placement: gesture.location,
        motion: gesture.movement.type,
        motionLabel: gesture.visual.motionLabel,
        cue: gesture.visual.cue,
      },
    ]),
  ),
)

export const signPracticePrompts = {
  Hello: 'What greeting can you use when you meet someone?',
  'Good morning': 'What greeting do you use in the morning?',
  'Thank you': 'What do you sign to show gratitude?',
  Goodbye: 'What do you sign when you are leaving?',
  Water: 'What would you ask for when you are thirsty?',
  Food: 'What would you ask for when you are hungry?',
  Help: 'What would you ask for when you need assistance?',
  Please: 'What polite sign do you use when making a request?',
  Mother: 'Which sign means your female parent?',
  Father: 'Which sign means your male parent?',
  Friend: 'Which sign means a person you know and like?',
  Teacher: 'Which person helps students learn?',
  One: 'Which number comes before two?',
  Two: 'Which number comes after one?',
  Five: 'How many fingers are on one open hand?',
  Ten: 'Which number comes after nine?',
  Doctor: 'Which medical professional treats people who are ill?',
  Pain: 'What do you express when part of your body hurts?',
  Medicine: 'What might you take to treat an illness?',
  Emergency: 'What situation needs immediate help?',
  What: 'Which question sign asks about a thing or action?',
  Where: 'Which question sign asks about a place?',
  Who: 'Which question sign asks about a person?',
  Why: 'Which question sign asks for a reason?',
}

export function getSignVisual(term) {
  return signVisuals[term] || signVisuals.Hello
}

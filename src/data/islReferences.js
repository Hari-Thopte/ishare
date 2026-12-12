/** @type {Readonly<Record<string, string>>} */
export const officialSignVideos = Object.freeze({
  Hello: 'https://www.youtube.com/watch?v=yBQA3coUjH0',
  'Good morning': 'https://www.youtube.com/watch?v=L37McuHckSI',
  'Thank you': 'https://www.youtube.com/watch?v=wK8amEJAK1Y',
  Goodbye: 'https://www.youtube.com/watch?v=O6YJgD20e2g',
  Sorry: 'https://www.youtube.com/watch?v=TiPPYhh323E',
  Happy: 'https://www.youtube.com/watch?v=p9SdpeHMkZ0',
  Water: 'https://www.youtube.com/watch?v=SlORjr0kUM4',
  Food: 'https://www.youtube.com/watch?v=IVY4EYIVHMI',
  Help: 'https://www.youtube.com/watch?v=kczu9EUH3cU',
  Please: 'https://www.youtube.com/watch?v=0Ym_Okd4Enw',
  Mother: 'https://www.youtube.com/watch?v=Kxj8mG2kNCc',
  Father: 'https://www.youtube.com/watch?v=iFW5Yv8aqcw',
  Friend: 'https://www.youtube.com/watch?v=z2B7VrBSA5c',
  Teacher: 'https://www.youtube.com/watch?v=Qy_q0sAucuw',
  One: 'https://www.youtube.com/watch?v=JqYgieV_rRo',
  Two: 'https://www.youtube.com/watch?v=MhHOduyqKv4',
  Three: 'https://www.youtube.com/watch?v=Sh3P9rHIKOM',
  Four: 'https://www.youtube.com/watch?v=ouQmvo795rE',
  Five: 'https://www.youtube.com/watch?v=BYnUpQfk3Ts',
  Six: 'https://www.youtube.com/watch?v=T6vd9Criu48',
  Seven: 'https://www.youtube.com/watch?v=MZZ52lsCfSw',
  Eight: 'https://www.youtube.com/watch?v=l_QL6DBEeFk',
  Nine: 'https://www.youtube.com/watch?v=-NQKa7Pmhx4',
  Ten: 'https://www.youtube.com/watch?v=eSFyfkFVTIU',
  Doctor: 'https://www.youtube.com/watch?v=QG5qHBcnsm4',
  Pain: 'https://www.youtube.com/watch?v=NybuPUxawMA',
  Medicine: 'https://www.youtube.com/watch?v=2I4giWo0Ikg',
  Emergency: 'https://www.youtube.com/watch?v=hnwJMWsU8tg',
  What: 'https://www.youtube.com/watch?v=4accXsYqRnA',
  Where: 'https://www.youtube.com/watch?v=8wgrPnyzpMw',
  Who: 'https://www.youtube.com/watch?v=bpmMhF-zjt4',
  Why: 'https://www.youtube.com/watch?v=ZKd0Dtv-tpk',
})

export const islrtcDictionaryUrl = 'https://islrtc.nic.in/isl-dictionary/'

/**
 * @param {string} term
 * @returns {import('../types.d.ts').SignReference}
 */
export function getISLReference(term) {
  return Object.freeze({
    sourceName: 'Indian Sign Language Research and Training Centre',
    sourceKind: officialSignVideos[term] ? 'official-dictionary-video' : 'official-dictionary-search',
    resourceUrl: officialSignVideos[term] || islrtcDictionaryUrl,
    educatorReviewStatus: 'pending',
    reviewedBy: null,
    reviewedAt: null,
    datasetId: null,
  })
}

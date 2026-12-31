// Every score explanation in one place, so the wording can be edited here only.
// Opened by tapping a score (components/ScoreInfo.tsx).
//
// Each text was checked against the code that makes the score:
//   ProForm Rating: calcOVR in lib/kicker.ts · Form score: weightedTechniqueScore in lib/checks.ts
//   Technique / Knowledge / Application: lib/attributeScores.ts · Development level: getTier in lib/kicker.ts
//   Checkpoint definitions: lib/checkpointInfo.ts (Coach Mike's approved text, used as written).
//
// KID   = for athletes inside the app (Home, Profile, Progress, My Kicks, the analysis result).
// COACH = for college coaches on the public recruiting page (/r/[id]).
import { CHECKPOINT_INFO } from '@/lib/checkpointInfo'
import { CHECKS, type CurrentCheckKey } from '@/lib/checks'

export type ScoreExplanation = { name: string; sections: { label: string; text: string }[] }

/** The line at the top of the public recruiting page, opened by "About these scores". */
export const COACH_ABOUT: ScoreExplanation = {
  name: 'About these scores',
  sections: [{
    label: 'How it works',
    text: "ProForm AI Lab grades a kicker's technique against Coach Mike Hollis's ProForm method (NFL Pro Bowl and All-Pro kicker). Every score comes from video analysis of form only. Results like made/missed and distance are reported by the athlete.",
  }],
}

export const COACH = {
  formScore: {
    name: 'Form score',
    sections: [
      { label: 'What it is', text: "How closely this kick matched Coach Mike's ProForm technique, 0–100." },
      { label: 'Where it comes from', text: 'The average of the ProForm checkpoints that could be graded from this video (the two plant-skip checkpoints count half each).' },
      { label: 'What good looks like', text: '80+ is solid ProForm technique. 65–79 is developing. Under 65 needs work.' },
    ],
  },
  ovr: {
    name: 'ProForm Rating (OVR)',
    sections: [
      { label: 'What it is', text: "The athlete's overall technique rating, up to 97." },
      { label: 'Where it comes from', text: 'The average of the athlete\'s best form score in each kick type they have filmed (field goal, kickoff, punt). It shows their best demonstrated technique: a weaker kick of the same type never lowers it.' },
    ],
  },
  level: {
    name: 'Development level',
    sections: [
      { label: 'What it is', text: 'A development stage based on the ProForm Rating: Foundation (under 60), Developing (60–69), Proficient (70–79), Advanced (80–89), Elite (90+).' },
      { label: 'Good to know', text: 'A personal development stage, never a ranking against other athletes.' },
    ],
  },
  technique: {
    name: 'Technique',
    sections: [
      { label: 'What it is', text: "The athlete's recent form, 0–100." },
      { label: 'Where it comes from', text: 'A weighted average of the last 10 form scores, with the newest kicks counting the most. It starts after 3 scored kicks.' },
    ],
  },
  knowledge: {
    name: 'Knowledge',
    sections: [
      { label: 'What it is', text: 'How well the athlete knows the ProForm method, 0–100.' },
      { label: 'Where it comes from', text: 'The share of the Knowledge Check questions the athlete has answered correctly.' },
    ],
  },
  application: {
    name: 'Application',
    sections: [
      { label: 'What it is', text: 'How well the athlete fixes their coaching point from one kick to the next, 0–100. A coachability signal.' },
      { label: 'Where it comes from', text: 'Each analysis gives the athlete one Top Fix. On the next kick, full points if that checkpoint is now correct, partial points if it improved but isn\'t correct yet. The score is the average of the last 8 tries.' },
    ],
  },
  improvement: {
    name: 'Technique score over time',
    sections: [
      { label: 'What it shows', text: "Each point is the athlete's Technique score on that day: the average of their last 10 ProForm form scores, with recent kicks counting most. A rising line means their technique is improving. Only kicks graded by the current 10-checkpoint ProForm system are included." },
    ],
  },
  fixed: {
    name: 'Top Fixes fixed',
    sections: [
      { label: 'What it is', text: 'Main corrections (Top Fixes) the athlete went on to fix: a later kick graded that checkpoint correct.' },
    ],
  },
  activity: {
    name: 'Kicks analyzed',
    sections: [
      { label: 'What it is', text: 'How many of the athlete\'s kicks have a ProForm form score, and when they started training with ProForm.' },
    ],
  },
  results: {
    name: 'Self-reported results',
    sections: [
      { label: 'What it is', text: 'Made/missed and distance, entered by the athlete. They are not verified by ProForm AI Lab.' },
      { label: 'Good to know', text: 'Results are never used in any ProForm score or in the coaching feedback.' },
    ],
  },
} satisfies Record<string, ScoreExplanation>

/** One ProForm checkpoint, from Coach Mike's approved checkpoint text. */
export function coachCheckpoint(key: CurrentCheckKey): ScoreExplanation {
  const info = CHECKPOINT_INFO[key]
  const name = CHECKS.find(c => c.key === key)?.name ?? key
  return {
    name,
    sections: [
      { label: 'What it is', text: info.what },
      { label: 'What correct looks like', text: info.lookFor },
      { label: 'Scoring', text: '80+ on a checkpoint means it is graded correct.' },
    ],
  }
}

/** Checkpoint explanation looked up by its name (the recruiting page receives names). */
export function coachCheckpointByName(name: string): ScoreExplanation | null {
  const def = CHECKS.find(c => c.name === name)
  return def ? coachCheckpoint(def.key as CurrentCheckKey) : null
}

const what = (t: string) => ({ label: 'What it is', text: t })
const from = (t: string) => ({ label: 'Where it comes from', text: t })
const raise = (t: string) => ({ label: 'How to raise it', text: t })

/** Athlete-facing explanations: short, plain words. */
export const KID = {
  ovr: {
    name: 'ProForm Rating',
    sections: [
      what('Your overall kicker rating.'),
      from("The average of your best form score for each kick type you've tried (field goal, kickoff, punt), up to 97. It starts at 60 until your first scored kick. A weaker kick of the same type never lowers it."),
      raise('Beat your best form score.'),
    ],
  },
  level: {
    name: 'Development level',
    sections: [
      what('Your stage as a kicker: Foundation, Developing, Proficient, Advanced or Elite.'),
      from('Your ProForm Rating: under 60 is Foundation, 60 to 69 Developing, 70 to 79 Proficient, 80 to 89 Advanced, 90 and up Elite. It shows your own progress, not a ranking against other kickers.'),
      raise('Raise your ProForm Rating.'),
    ],
  },
  best: {
    name: 'Best',
    sections: [what('Your highest form score on any kick.'), raise('Beat it on your next kick.')],
  },
  average: {
    name: 'Average',
    sections: [
      what('The average form score of all your scored kicks.'),
      raise('Keep working on your Top Fix so every kick scores higher, not just one.'),
    ],
  },
  analyzed: {
    name: 'Analyzed',
    sections: [what("How many kicks you've saved, including ones without video. It's just a count: it doesn't change your scores.")],
  },
  formScore: {
    name: 'Form score',
    sections: [
      what("How close your form was to Coach Mike's on that kick, from 0 to 100."),
      from('The average of the checkpoints that could be graded from your video (the two plant-skip checkpoints count half each). Green is 80 and up, yellow 65 to 79, red under 65.'),
      raise('Fix your Top Fix, and film from the side and from behind so more checkpoints get graded.'),
    ],
  },
  checkpoints: {
    name: 'Checkpoint tiles',
    sections: [
      what("Your score on each checkpoint, from 0 to 100. 80 or more means it's correct. A dash means it couldn't be graded from that video."),
      { label: 'Tip', text: "Tap a tile for its full name and Coach Mike's feedback." },
    ],
  },
  technique: {
    name: 'Technique',
    sections: [
      what('Your form over your recent kicks.'),
      from('Your last 10 form scores, with your newest kicks counting the most. It needs 3 scored kicks to start.'),
      raise('Work on your Top Fix, then film a new kick.'),
    ],
  },
  knowledge: {
    name: 'Knowledge',
    sections: [
      what('How well you know the ProForm method.'),
      from("Out of all the Knowledge Check questions, the share you've gotten right at least once. Wrong answers never lower it."),
      raise('Answer more Knowledge Check questions.'),
    ],
  },
  application: {
    name: 'Application',
    sections: [
      what('How well you fix what Coach Mike tells you to fix.'),
      from("Every kick gives you one Top Fix. On your next kick, if that checkpoint is now correct, you get full points for that kick. If it got better but isn't correct yet, you get partial points. Your score is the average of your last 8 tries. It needs 2 analyzed kicks to start."),
      raise('On your next kick, focus on fixing your Top Fix.'),
    ],
  },
  streak: {
    name: 'Streak',
    sections: [what('How many days in a row you\'ve saved at least one kick. It keeps going if you kicked today or yesterday. Miss a full day and it starts over.')],
  },
  reportCard: {
    name: 'Kick Report Card',
    sections: [
      what('Each checkpoint, with how it looked on your latest kick: Good, Needs work, or not visible in that video.'),
      { label: 'The arrows', text: 'Your last 3 graded scores on that checkpoint compared with the 3 before them. Up 5 points or more is Improving, down 5 or more is Slipping, anything in between is Steady.' },
      raise('Work on your Top Fix and keep filming so each checkpoint gets graded.'),
    ],
  },
} satisfies Record<string, ScoreExplanation>

/** One checkpoint tile: its full name, the score, and the feedback from that analysis. */
export function kidCheckpointTile(item: { name: string; score: number | null; seen?: string | null; fix?: string | null }): ScoreExplanation {
  const sections: ScoreExplanation['sections'] = [
    item.score === null
      ? { label: 'Your score', text: "Not graded: this checkpoint couldn't be seen clearly in this video." }
      : { label: 'Your score', text: `${item.score} out of 100. ${item.score >= 80 ? "80 or more means it's correct." : 'It counts as correct at 80 or more.'}` },
  ]
  if (item.seen) sections.push({ label: 'What Coach Mike saw', text: item.seen })
  if (item.fix) sections.push({ label: 'Fix', text: item.fix })
  return { name: item.name, sections }
}

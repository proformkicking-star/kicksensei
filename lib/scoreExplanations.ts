// Every score explanation in one place, so the wording can be edited here only.
// Opened by tapping a score (components/ScoreInfo.tsx).
//
// Each text was checked against the code that makes the score:
//   ProForm Rating: calcOVR in lib/kicker.ts · Form score: weightedTechniqueScore in lib/checks.ts
//   Technique / Knowledge / Application: lib/attributeScores.ts · Development level: getTier in lib/kicker.ts
//   Checkpoint definitions: lib/checkpointInfo.ts (Coach Mike's approved text, used as written).
//
// COACH = for college coaches on the public recruiting page (/r/[id]).
// (The athlete-facing "kid" versions will be added here with the score-explanations task.)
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
    name: 'Rate of improvement',
    sections: [
      { label: 'What it is', text: "The change in the athlete's Technique score from their first evaluation to now." },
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

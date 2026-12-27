// Knowledge Check question bank (approved by Coach Mike, 2026-12-24; 3 more approved 2026-12-27).
// From the ProForm knowledge base plus Coach Mike's own wording. No AI at runtime.
// Never change an `id` once it's live: saved answers point at it. To retire a question,
// delete it (old answers to it stop counting); to reword one, keep its id.
import type { CheckKey } from '@/lib/checks'

export type KnowledgeQuestion = {
  id: string
  /** The technique check it teaches (asked first when it's the athlete's Top Fix); null = general. */
  check: CheckKey | null
  question: string
  options: [string, string, string, string]
  /** Index of the right option in `options` (they're shuffled on screen). */
  answer: 0 | 1 | 2 | 3
  explanation: string
}

export const KNOWLEDGE_QUESTIONS: KnowledgeQuestion[] = [
  // ── Stance
  { id: 'stance-weight', check: 'stance', question: 'Roughly how much of your weight should be on your front (plant) foot in the stance?',
    options: ['About 30–40%', 'An even 50/50', 'About 60–70%', 'Nearly all of it'], answer: 2,
    explanation: 'The rock shifts most of your weight forward so your body is ready to move toward the ball.' },
  { id: 'stance-rock', check: 'stance', question: 'What is "the rock" in the stance?',
    options: ['Rocking back onto your heels', 'A slight forward bend of the front knee while the torso stays vertical', 'Leaning your chest over your front foot', 'Swaying side to side to stay loose'], answer: 1,
    explanation: 'The rock moves your weight forward through the knee, not by leaning the upper body.' },
  { id: 'stance-width', check: 'stance', question: 'How far apart should your feet be side to side in the stance?',
    options: ['Touching, like on a balance beam', 'Directly under your hips', 'Wider than your shoulders, like a lineman', 'As wide as is comfortable'], answer: 1,
    explanation: 'Kickers move forward, not sideways, so the feet sit under the hips.' },
  { id: 'stance-lean', check: 'stance', question: 'In the stance, which part of your body leans?',
    options: ['Only the lower body; chest up, head up', 'The chest and shoulders', 'The head, so you can see the ball', 'Nothing at all'], answer: 0,
    explanation: 'Dropping the chest or leaning the upper body is a stance fault.' },

  // ── Tall body off the first step
  { id: 'tall-body', check: 'firstStep', question: 'What does "tall body" mean?',
    options: ['Standing on your toes', 'Torso vertical, with no forward lean', 'Keeping your arms high', 'Taking the biggest steps you can'], answer: 1,
    explanation: 'The torso stays tall and vertical from the stance all the way through the approach.' },
  { id: 'first-step-pull', check: 'firstStep', question: 'How should you move forward on your first step?',
    options: ['Push off hard, like a sprint start', 'Lean forward and let gravity carry you', 'Pull: the foot on the ground pulls back on the grass, so your body moves forward and stays tall', 'Hop into the step'], answer: 2,
    explanation: "For a right-footer, as the left foot lifts for the first step, the right foot pulls back on the grass. The ground can't move (you can't rotate the earth), so your body pulls forward instead." },
  { id: 'push-vs-pull', check: 'firstStep', question: 'There are two ways to move forward: push or pull. Pushing usually comes with…',
    options: ['A tall body', 'A forward lean', 'Lighter steps', 'A smaller backswing'], answer: 1,
    explanation: 'Pulling keeps the body tall while you step; pushing goes with a forward lean.' },
  { id: 'pulling-steps', check: 'firstStep', question: 'What should get you to the ball?',
    options: ['Your forward lean', 'Pushing off each step', 'Pulling steps with a tall body', 'A big jump at the end'], answer: 2,
    explanation: 'Stay tall and pull from the stance to the ball. Step length takes care of itself when you stay tall.' },
  { id: 'waist-every-phase', check: 'firstStep', question: 'Bending at the waist is…',
    options: ['Fine in the stance only', 'Fine on the first step only', 'A mistake in every phase', 'Needed to reach the ball'], answer: 2,
    explanation: 'Any fold at the waist breaks the tall body, in every phase of the kick.' },

  // ── The touch step
  { id: 'touch-step-what', check: 'touchStep', question: 'In ProForm, what is the "touch step"?',
    options: ['A hard drive step into the plant', 'The last step before the plant: for a right-footer, the right-foot step you come off of into the left plant foot', 'The first step out of the stance', 'The plant step itself'], answer: 1,
    explanation: 'It literally is a touch step: touch on, touch off.' },
  { id: 'touch-not-drive', check: 'touchStep', question: 'Many coaches call that last step the "drive step" or "power step". Why does ProForm call it a touch step?',
    options: ["Because it's the slowest step", 'Because you touch on and off it lightly instead of pushing or driving off it', 'Because your hand touches the ground', "Because it's the shortest step"], answer: 1,
    explanation: 'Driving off it aggressively is exactly what ProForm avoids.' },
  { id: 'frozen-pond', check: 'touchStep', question: 'Which image describes how your steps should feel?',
    options: ['Stomping through mud', 'Picking up speed on a frozen pond with about 1 inch of ice on top.', 'Sprinting up stairs', 'Jumping on a trampoline'], answer: 1,
    explanation: "You don't run fast on the ice, you build speed gradually with light, quiet touch steps. Push hard or put your weight down and you'd break through, or slip on the slick surface." },
  { id: 'straight-path', check: 'touchStep', question: 'What path should you run to the ball?',
    options: ['A curve that swings in toward the ball', 'A straight line alongside the ball, toward a wide plant foot', 'Straight at the ball', 'A zig-zag'], answer: 1,
    explanation: "Run alongside the ball like the horse in horse polo, and swing like the rider's mallet." },
  { id: 'lean-steering', check: 'touchStep', question: "On the approach, what's wrong with leaning toward your plant-foot side?",
    options: ['Nothing; it adds power', 'It sets up steering: the lean prepares a swing across your body', 'It only matters for punters', 'It makes the tee wobble'], answer: 1,
    explanation: "For a right-footer, leaning left goes with swinging left. It's hard to stay balanced and vertical while swinging left (you'd fall over), so a lean is your body getting ready for that lateral swing. That's steering the ball to the left, instead of letting the form send it straight." },

  // ── Backswing
  { id: 'backswing-size', check: 'backswing', question: 'How big should your backswing be?',
    options: ['As big as possible, for power', 'Very limited and natural', 'Heel all the way up to your glutes', 'Straight leg, trailing far behind'], answer: 1,
    explanation: "Power comes from body momentum and the leg's natural snap, not from a big windup." },
  { id: 'backswing-cost', check: 'backswing', question: 'Why does a big backswing cost power?',
    options: ['It adds spin to the ball', 'Your body has to stop at the plant to unwind it', 'It makes the kick too high', "It doesn't; bigger is better"], answer: 1,
    explanation: 'Your body has to stop at the plant to unwind it, so you lose your forward body weight and momentum.' },
  { id: 'backswing-aggression', check: 'backswing', question: 'A big backswing is often a sign of what?',
    options: ['Planting too wide', 'Aggression: trying to muscle the ball a long way down the field', 'Steps that are too light', 'Too tall a body'], answer: 1,
    explanation: 'Trying to kick it far with the leg makes the backswing grow. Power comes from body momentum instead.' },

  // ── Plant foot depth
  { id: 'ground-zero', check: 'plantDepth', question: 'What is "ground zero"?',
    options: ['Where the ball lands', 'Plant depth: the back of the plant heel level with where the ball sits on the ground', 'The middle of the uprights', 'Where your lineup starts'], answer: 1,
    explanation: 'Ground zero tells you how far forward or back to plant.' },
  { id: 'block-rule', check: 'plantDepth', question: 'Kicking off a field goal block, how do you adjust your plant depth?',
    options: ['No change', 'Move the plant heel back 1 inch from ground zero for every inch of block height', 'Move it forward 1 inch per inch of block', 'Plant 6 inches back'], answer: 1,
    explanation: 'A taller block means the heel goes a little further back.' },
  { id: 'block-2in', check: 'plantDepth', question: 'On a 2-inch block, where should your plant heel be?',
    options: ['Level with ground zero', '1 inch back', '2 inches back from ground zero', '2 inches forward'], answer: 2,
    explanation: 'One inch back for each inch of block height.' },
  { id: 'depth-javelin', check: 'plantDepth', question: 'The further forward your plant foot is, what does your body need to do?',
    options: ['Lean further over the ball', 'Be further back: a stronger javelin, with more of your body behind the ball', 'Stay straight up and down', 'Squat lower on the plant leg'], answer: 1,
    explanation: 'Rule of thumb: the further up the plant foot, the further back the body has to be.' },
  { id: 'kick-right-away', check: 'plantDepth', question: 'When should you kick after your plant foot lands?',
    options: ['After a short pause to balance', "As soon as your plant foot lands, you're kicking that football", 'Once your weight moves to your toes', 'Once your hips open'], answer: 1,
    explanation: "There's always a tiny delay, but the shorter it is, the better your timing." },
  { id: 'power-leak-toes', check: 'plantDepth', question: 'Which is a good example of a power leak?',
    options: ['A light touch step', 'Kicking the ball when your weight has shifted forward onto your plant toes instead of your heel', 'A tall body', 'A wide plant foot'], answer: 1,
    explanation: 'Your weight belongs on the plant heel at contact.' },

  // ── Other power leaks
  { id: 'power-leak-waist', check: 'firstStep', question: 'Why is bending at the waist a power leak?',
    options: ['It makes the kick too high', 'You lose your body weight, power and momentum', "It isn't; it adds power", 'It only matters in the stance'], answer: 1,
    explanation: 'Bending over at the waist takes your body out of the kick.' },
  { id: 'power-leak-backswing', check: 'backswing', question: 'A big, fast, hard backswing feels powerful. Why is it really a power leak?',
    options: ['It makes the ball spin', "It delays your timing, so your forward body weight and momentum can't go into the kick", "It isn't; bigger is always better", 'It tires your leg'], answer: 1,
    explanation: 'Power comes from forward momentum, not from stopping to swing the leg hard.' },
  { id: 'power-leak-hop', check: 'touchStep', question: 'Why is hopping into the ball a power leak?',
    options: ['It makes you too tall', 'You come down instead of forward, so you stop at the ball instead of gaining momentum', 'It makes the plant foot too wide', "It isn't a problem"], answer: 1,
    explanation: 'Hopping trades forward momentum for up-and-down movement.' },
  { id: 'hop-lineup', check: 'touchStep', question: "What's the most common reason a kicker hops into the ball?",
    options: ['Lining up too far back', "Lining up too close, so there's no urgency to run forward", 'Touch steps that are too light', "A plant foot that's too wide"], answer: 1,
    explanation: 'Forced forward momentum: line up far enough back that you feel forced to run forward just to reach your plant foot. Most kickers line up too close.' },
  { id: 'golden-ratio', check: null, question: 'Picture a bowling ball let go at the top of a hill with a steady slope. How should your approach speed build up?',
    options: ['Sprint hard out of the stance, then hold that speed', 'Start slow and speed up a little every step, still speeding up as you kick the ball', 'Run fast, then slow down near the ball so you can control the kick', 'Keep the same speed the whole way'], answer: 1,
    explanation: "Like the bowling ball, you speed up naturally every step: 2, 4, 6, 8, 10 miles an hour. Lining up far enough back means you have to keep speeding up just to reach your plant foot, and that speed goes into the football. You're still speeding up as you kick it." },
  { id: 'power-leak-open-foot', check: null, question: 'Why is kicking with an open foot a power leak?',
    options: ['It makes the ball go too high', 'It puts the groin in charge instead of the quad, and if you hit low near the toes, your foot gets twisted open at contact', "It isn't; it's more accurate", 'It only matters on kickoffs'], answer: 1,
    explanation: 'An open foot exposes the groin: one muscle on the inside of the thigh, instead of the four quad muscles. Hit low on the foot, down by the toes, and the impact pushes your toes back. Imagine the ball weighed 100 pounds: with your leg off to the side of the ball and only the inside of your foot near the toes hitting it, it would twist your foot and knee open even more. Keep the foot forward and hit off the top of the ankle.' },
  { id: 'contact-point', check: null, question: 'What should be the main contact point on your foot?',
    options: ['The side of the big toe', 'The tip of the toes', 'The top and front of the ankle, along with the top foot bone and lower shin', 'The side of the ankle'], answer: 2,
    explanation: 'With your toes forward, your foot, ankle and shin make a curve like a snow shovel, or a quarter pipe at a skate park. The belly of the football has the same curve, so at contact you want the two shapes to mesh.' },

  // ── Lateral plant foot location
  { id: 'plant-width-formula', check: 'lateralPlant', question: 'How do you work out your plant-foot width?',
    options: ['One foot-length from the ball', "38% of your kicking leg's length (waist to ground), in inches", 'Half your height', 'As close to the ball as you can'], answer: 1,
    explanation: "It's measured from the inside of the plant foot to the point of the ball on the ground." },
  { id: 'plant-too-close', check: 'lateralPlant', question: "What's the most common plant-foot mistake?",
    options: ['Planting too wide', 'Planting too close to the ball', 'Pointing the toes out', 'Planting too softly'], answer: 1,
    explanation: 'Most kickers plant too close, often because they were taught to.' },
  { id: 'plant-width-example', check: 'lateralPlant', question: 'Your kicking leg measures 40 inches from the waistline to the ground. About how far should the inside of your plant foot be from the ball?',
    options: ['About 8 inches', 'About 15 inches', 'About 20 inches', 'About 30 inches'], answer: 1,
    explanation: "38% of 40 is about 15. It's based on your leg length, not your height, because two kickers of the same height can have different leg lengths." },
  { id: 'plant-outside-edge', check: 'lateralPlant', question: 'If you lean sideways at the plant, which part of your plant foot do you land on?',
    options: ['The heel', 'The outside edge, where there are no cleats', 'The toes', 'The arch'], answer: 1,
    explanation: 'Landing on the outside edge gives you a high chance of slipping.' },

  // ── Javelin
  { id: 'javelin-line', check: 'javelin', question: 'Seen from the side at contact, the javelin is a straight line from…',
    options: ['Your toes to your head', 'The outside of the plant kneecap, through the hips, to the base of the neck', 'Your kicking foot to your shoulder', 'The ball to the top of your head'], answer: 1,
    explanation: 'Like a javelin stuck in the ground, with your body behind the ball.' },
  { id: 'body-behind', check: 'javelin', question: 'At impact, where should your body be?',
    options: ['Over the ball', 'Behind the ball', 'Ahead of the ball', 'Off to the side'], answer: 1,
    explanation: 'Leaning over the ball with your hips bent is a javelin fault.' },
  { id: 'plant-knee', check: 'javelin', question: 'How much should your plant knee bend at contact?',
    options: ['A deep squat, for power', 'A slight bend only', 'Locked straight', 'As much as the kicking knee'], answer: 1,
    explanation: 'Too much bend turns into a weak squat.' },
  { id: 'leg-lockout', check: 'javelin', question: 'Should you force your kicking leg to lock before contact?',
    options: ['Yes, lock it early', 'No; it locks out, or nearly, as the ball leaves your foot', 'Only on long kicks', 'Keep it bent the whole time'], answer: 1,
    explanation: 'It locks out, or nearly, as the ball leaves your foot. A good javelin, with your body behind the ball, gives the leg time to lock out. If your body is upright next to the ball, or in front of it, you hit the ball with a bent knee and lock out long after the ball is gone.' },

  // ── Follow-through: high leg
  { id: 'high-why', check: 'highLeg', question: 'Why is a good follow-through high?',
    options: ['You kick upward on purpose', "The javelin keeps your body out of your leg's way", 'You throw your arms up', 'You jump at contact'], answer: 1,
    explanation: "A high follow-through is a result of good form, not something you force." },
  { id: 'low-check', check: 'highLeg', question: 'Your follow-through is low or cut off. What two things should you check first?',
    options: ["Your javelin, and whether you're swinging forward instead of across your body", 'Your arms and your shoulders', 'Swinging harder and kicking higher on purpose', 'Looking down longer and slowing your approach'], answer: 0,
    explanation: 'The follow-through is a result of everything before it: body position (javelin), timing, momentum and a forward swing.' },
  { id: 'cut-off-brain', check: 'highLeg', question: 'You stay tall and balanced but swing across your body (to the left, for a right-footer). Why does your follow-through get cut off?',
    options: ['The ball is too heavy', "Your brain stops the leg so you don't twist and fall over", 'Your plant foot slips', "It doesn't; it goes higher"], answer: 1,
    explanation: 'A high leg swinging sideways while your body moves forward would twist you off balance, so your brain cuts it short.' },
  { id: 'one-oclock', check: 'highLeg', question: "For a right-footed kicker, which way should the swing go?",
    options: ['Your left shoulder', '1 o\'clock', '9 o\'clock', 'The left upright'], answer: 1,
    explanation: 'If 12 o\'clock is your target, 1 o\'clock is where you should feel like you\'re swinging. (Left-footed: 11 o\'clock.) Never "finish to your shoulder".' },
  { id: 'counter-arm', check: 'highLeg', question: 'Some right-footed kickers throw their left arm hard across their body at impact. Why does that happen?',
    options: ['It adds power to the kick', "It balances a swing that's going hard to the left, toward 10 or 9 o'clock, which is steering", "It's what good punters do", 'It helps keep the plant foot down'], answer: 1,
    explanation: "That's a counter arm, and it's a fault. It only shows up to balance a swing going across the body. With a forward swing toward 1 o'clock there's nothing to counter. Good punters swing straight and keep their arms at their sides. Don't think about your arms; keep your chest forward and your arms will follow your balance." },
  { id: 'boat-anchor', check: 'highLeg', question: "A right-footed kicker swings toward 1 o'clock, but finishes with the body facing 12 o'clock. What turns the body toward 12 o'clock?",
    options: ["Trying to finish toward 12 o'clock with the leg", 'The plant foot brakes the left side while the right side keeps moving forward, so the body pivots naturally', 'Throwing the left arm across the body', 'Turning the hips toward the target before contact'], answer: 1,
    explanation: "Think of a boat and an anchor. The plant foot is the anchor and you're the boat. The anchor grabs, the boat keeps going forward until the rope tightens, then it swings toward the anchor. The javelin brakes your left side, your right side keeps going toward 1 o'clock, and your body pivots to 12 o'clock on its own. Never try to swing or finish to 12 o'clock; that's steering. (Left-footed: swing toward 11 o'clock, and the pivot still turns you to 12.)" },
  { id: 'head-down', check: 'highLeg', question: 'Why is a "head down" follow-through a problem?',
    options: ['You lose sight of the ball', 'Your body follows your head: a down head brings your body down, and a down body blocks the follow-through', 'It looks bad on video', "It isn't a problem"], answer: 1,
    explanation: 'Coach Mike calls the head-down follow-through garbage for exactly this reason.' },

  // ── Forward plant foot skip
  { id: 'skip-land', check: 'plantSkip', question: 'After contact, where should your plant foot land?',
    options: ['To the side of where it planted', 'Straight down the field, directly in front of where it planted', 'Behind the plant spot', 'It should stay on the ground'], answer: 1,
    explanation: 'A forward skip shows your body kept moving toward the target.' },
  { id: 'skip-left', check: 'plantSkip', question: 'For a right-footer, the plant foot landing to the left of its spot usually means…',
    options: ['A great kick', 'A lateral swing or a lateral lean', "A tee that's too low", 'Too many touch steps'], answer: 1,
    explanation: 'Your body went sideways instead of straight down the field.' },
  // ── Same kick at every distance (approved 2026-12-26)
  { id: 'same-every-distance', check: null, question: 'How should your kick change on a short extra point compared with a long field goal?',
    options: ['Lay off on the short one, it feels easy', 'Kick harder on the long one', "It doesn't change: same approach, same speed, same firm swing", 'Shorten your approach on the short one'], answer: 2,
    explanation: 'Distance does not change ProForm technique. Kick the ball the same way every single time, no matter how close or far you are from the goalposts.' },
  { id: 'lay-off-miss', check: null, question: 'With ProForm, what usually happens when you lay off on a short kick because it feels easy?',
    options: ['It goes straight and high', 'It usually misses right and flies low (right-footed)', 'It goes farther', 'Nothing changes'], answer: 1,
    explanation: "Laying off ruins your consistency. The answer is not to kick hard, it's to kick FIRM, every time. (Left-footed: it usually misses left.)" },
  { id: 'finish-facing', check: 'plantSkip', question: 'At the end of the kick, which way should you be facing?',
    options: ['Your kicking-foot side', 'The direction the ball is travelling', 'Back toward the tee', 'The sideline'], answer: 1,
    explanation: "The kicking foot lands, the plant foot catches up, and you finish facing the ball's flight." },
]

export type KnowledgeAnswer = { question_id: string; correct: boolean; answered_at?: string }

/** Knowledge = % of the question bank answered correctly at least once. */
export function knowledgeScore(answers: KnowledgeAnswer[]): number {
  const ids = new Set(KNOWLEDGE_QUESTIONS.map(q => q.id))
  const right = new Set(answers.filter(a => a.correct && ids.has(a.question_id)).map(a => a.question_id))
  return Math.round((right.size / KNOWLEDGE_QUESTIONS.length) * 100)
}

// ─── Retakes, spacing and the monthly refresher (approved 2026-12-26) ────────────────────────
// Everything below is worked out from the saved answers (one row per answer, never edited),
// so it works the same on every device and needs no extra storage.
//  - A question counts once, the first time it is answered correctly (knowledgeScore above).
//  - A missed question rests until 5 other questions have been answered, or until the next day.
//  - Monthly refresher (recommended, optional): 30 days after the first answer, and 30 days
//    after each refresher starts, the athlete is invited to retake all questions. A refresher
//    answer is an answer to a question already answered correctly before. The score never drops.

/** A missed question comes back after this many answers to other questions (or the next day). */
export const RETRY_AFTER_QUESTIONS = 5
/** Days between monthly refreshers. */
export const REFRESHER_DAYS = 30
const DAY_MS = 86_400_000

type Timed = KnowledgeAnswer & { t: number }

/** Answers to current questions, oldest first, with a time (answers without one count as long ago). */
function timeline(answers: KnowledgeAnswer[]): Timed[] {
  const ids = new Set(KNOWLEDGE_QUESTIONS.map(q => q.id))
  return answers
    .filter(a => ids.has(a.question_id))
    .map((a, i) => ({ ...a, t: a.answered_at ? Date.parse(a.answered_at) || i : i }))
    .sort((a, b) => a.t - b.t)
}

const localDay = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` }

/** Whether a question can be asked now. Only a question whose latest answer was wrong has to rest. */
export function retryStatus(answers: KnowledgeAnswer[], questionId: string, now = Date.now()): { ready: boolean; questionsLeft: number } {
  const tl = timeline(answers)
  let last = -1
  for (let i = tl.length - 1; i >= 0; i--) if (tl[i].question_id === questionId) { last = i; break }
  if (last < 0 || tl[last].correct) return { ready: true, questionsLeft: 0 }
  const others = tl.slice(last + 1).filter(a => a.question_id !== questionId).length
  const questionsLeft = Math.max(0, RETRY_AFTER_QUESTIONS - others)
  return { ready: questionsLeft === 0 || localDay(tl[last].t) !== localDay(now), questionsLeft }
}

export type RefresherRound = { start: number; done: Set<string>; complete: boolean }

/** The refresher in progress (started in the last 30 days), or null. */
export function refresherRound(answers: KnowledgeAnswer[], now = Date.now()): RefresherRound | null {
  const tl = timeline(answers)
  const rightBefore = new Set<string>()
  let start: number | null = null
  for (const a of tl) {
    if (rightBefore.has(a.question_id) && (start === null || a.t - start >= REFRESHER_DAYS * DAY_MS)) start = a.t
    if (a.correct) rightBefore.add(a.question_id)
  }
  if (start === null || now - start >= REFRESHER_DAYS * DAY_MS) return null
  const done = new Set(tl.filter(a => a.correct && a.t >= start!).map(a => a.question_id))
  return { start, done, complete: done.size >= KNOWLEDGE_QUESTIONS.length }
}

/** True when the monthly refresher should be recommended (even at 100%). */
export function refresherDue(answers: KnowledgeAnswer[], now = Date.now()): boolean {
  const tl = timeline(answers)
  if (!tl.length || now - tl[0].t < REFRESHER_DAYS * DAY_MS) return false
  return refresherRound(answers, now) === null
}

/**
 * The next question, or null when none is ready.
 * 1. Questions never answered correctly (Top Fix ones first, then never tried, then missed ones
 *    that have rested long enough).
 * 2. During a refresher (one in progress, or `startRefresher` after the athlete tapped Start):
 *    the questions not yet answered correctly in this refresher, in random order.
 * `skip` avoids repeating the question just shown.
 */
export function nextKnowledgeQuestion(
  answers: KnowledgeAnswer[], topFixKey: string | null, skip?: string,
  opts: { startRefresher?: boolean; now?: number } = {},
): KnowledgeQuestion | null {
  const now = opts.now ?? Date.now()
  const right = new Set(answers.filter(a => a.correct).map(a => a.question_id))
  const tried = new Set(answers.map(a => a.question_id))
  const ready = (q: KnowledgeQuestion) => q.id !== skip && retryStatus(answers, q.id, now).ready
  const open = KNOWLEDGE_QUESTIONS.filter(q => !right.has(q.id) && ready(q))
  if (open.length) {
    return open.find(q => topFixKey && q.check === topFixKey)
      ?? open.find(q => !tried.has(q.id))
      ?? open[0]
  }
  const round = refresherRound(answers, now)
  if (round ? round.complete : !opts.startRefresher) return null
  const pool = KNOWLEDGE_QUESTIONS.filter(q => !(round?.done.has(q.id)) && ready(q))
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null
}

export type MissedQuestion = { question: KnowledgeQuestion; inRefresher: boolean; ready: boolean; questionsLeft: number }

/** Questions still to get right: never answered correctly but tried, plus refresher misses. */
export function missedQuestions(answers: KnowledgeAnswer[], now = Date.now()): { missed: MissedQuestion[]; untried: number } {
  const tl = timeline(answers)
  const right = new Set(tl.filter(a => a.correct).map(a => a.question_id))
  const tried = new Set(tl.map(a => a.question_id))
  const round = refresherRound(answers, now)
  const missedInRound = new Set(round ? tl.filter(a => a.t >= round.start && !a.correct).map(a => a.question_id) : [])
  const missed: MissedQuestion[] = []
  for (const q of KNOWLEDGE_QUESTIONS) {
    const everyday = tried.has(q.id) && !right.has(q.id)
    const refresher = !everyday && !!round && missedInRound.has(q.id) && !round.done.has(q.id)
    if (everyday || refresher) missed.push({ question: q, inRefresher: refresher, ...retryStatus(answers, q.id, now) })
  }
  return { missed, untried: KNOWLEDGE_QUESTIONS.filter(q => !tried.has(q.id)).length }
}

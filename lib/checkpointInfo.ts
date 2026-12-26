// Athlete-facing explanation of each ProForm checkpoint, opened from the (i) icon on the
// results screen and in Technique Check Trends.
//
// Every sentence here is taken from Coach Mike's approved material: the technique
// reference (lib/ai/techniqueReference.ts), the knowledge base and its ProForm Method
// section (lib/ai/knowledgeBase.ts). Do not write new coaching text here.
//
// PLACEHOLDER = approved text still to be supplied by Coach Mike. A null field is never
// shown to athletes; the rest of the panel still is.
import type { CurrentCheckKey } from '@/lib/checks'

export type CheckpointInfo = {
  /** What the checkpoint is. */
  what: string
  /** Why it matters. null = PLACEHOLDER. */
  why: string | null
  /** What a correct rep looks like. */
  lookFor: string
  /** Common faults. */
  faults: string[]
  /** Coach Mike's reference photos in public/reference/ (file names without .jpg). */
  photos: string[]
}

export const CHECKPOINT_INFO: Record<CurrentCheckKey, CheckpointInfo> = {
  stance: {
    what: 'Standing still at your start position, before the first step.',
    why: 'The rock in the stance starts the motion so no forward lean is needed.',
    lookFor: 'Tall and slightly forward at the same time. The body stays tall (head over hips, no bend at the waist) but the whole body shifts slightly forward so about 60% of the weight is on the front foot and 40% on the back foot. Shoulders are level and arms relaxed.',
    faults: [
      '50/50 or sitting back: head and hips centered between the feet or behind center, too upright with no forward shift',
      'Too far forward: most of the weight on the front foot and falling into the first step',
      'Bending at the waist: any forward bend at the waist or hips, even a slight one',
      'Hunched shoulders',
      'Leaning or shifting weight to one side',
    ],
    photos: ['01_stance_side_wide', '01_stance_back'],
  },
  firstStep: {
    what: 'Your first step is landing while the back foot pulls you forward.',
    why: 'Pull, don\'t push. Pulling keeps the body tall; pushing comes with a forward lean.',
    lookFor: 'The kicker steps forward while staying tall, straight forward, not stepping out or stepping in. The torso stays tall and vertical with the chest up and no fold at the waist. As the first step lands, the back foot actively pulls the body forward.',
    faults: [
      'Passive back foot: the back foot just sits or drags instead of actively pulling',
      'Bending forward at the waist, so the torso is no longer vertical',
      'Head dropping down toward the ball',
      'Hips sitting back or butt sticking out',
      'Leaning to one side',
      'First step not straight forward: stepping out or stepping in',
    ],
    photos: ['02_first_step_side_wide', '02_first_step_back'],
  },
  touchStep: {
    what: 'A touch step is a light, quiet step: touch on, touch off, never push or drive off it. Every approach step is a touch step; this checkpoint looks at the last one, right before the plant, once it has landed and the trailing leg is extended long behind.',
    why: null, // PLACEHOLDER: Coach Mike to supply why the tall body off the touch step matters.
    lookFor: 'The torso stays tall and vertical, with no bend at the waist or chest. The legs are free.',
    faults: [
      'Torso leaning forward or folding at the waist',
      'Leaning back too early',
      'Leaning sideways',
      'Pushing or driving off the touch step',
    ],
    photos: ['03_touch_step_side_wide', '03_touch_step_back'],
  },
  backswing: {
    what: 'The kicking leg at the top of its backswing. The plant foot is not fully down yet; it\'s on its way down to the ground.',
    why: 'Excessive backswing interferes with coordinating body movement and the forward swing. Any big backswing makes the body stop at the plant to unwind it, so the swing becomes aggressive and the forward body weight and momentum are lost.',
    lookFor: 'The thigh and knee drive forward off the touch step, the knee bends naturally, and the kicking shin ends up as close to parallel with the ground as possible. The parallel shin is a result, not something the kicker forces.',
    faults: [
      'Too big a backswing: the foot goes up past parallel and the shin points up toward the sky',
      'The foot hangs low or the leg stays stiff and straight',
      'Forcing it: yanking the heel up or pulling the leg back on purpose',
    ],
    photos: ['04_backswing_side_wide', '04_backswing_side_zoom'],
  },
  plantDepth: {
    what: 'Where the plant foot lands front to back, judged at ball contact.',
    why: 'A forward plant foot is intentional and not an error; it ties directly into the javelin. The further up the plant foot, the further back the body has to be (a stronger javelin, more of the body behind the ball).',
    lookFor: 'At contact, the plant foot\'s heel is even with the seam of the ball. With a tee, the heel moves back from the seam by 1 inch for every inch of tee height.',
    faults: [
      'Heel behind the seam of the ball (plant foot too far back), so the kicker reaches for it',
      'Heel past the seam of the ball (plant foot too far forward), so the body can\'t get the javelin lean',
      'Plant toes not pointed at the target',
    ],
    photos: ['05_plant_depth_side_wide', '05_plant_depth_side_closeup'],
  },
  lateralPlant: {
    what: 'The side-to-side gap between the inside edge of the plant foot and the point where the ball sits on the ground or tee, judged at ball contact.',
    why: 'The goal is to kick the inside panel of the ball, and a wider plant foot gives the kicking leg room to hit the inside panel cleanly and freely. A wider plant forces a taller, more balanced body.',
    lookFor: 'The gap should be 38% of your leg length (floor to waistline), in inches. If the plant foot is off, wider is the better miss.',
    faults: [
      'Too close (the worse miss): the plant foot is jammed in, which cramps the swing and takes away room to hit the inside panel cleanly',
      'Too wide: the kicker reaches and can lose the javelin line',
      'Loose or floppy kicking ankle at contact',
    ],
    photos: ['06_lateral_plant_back_wide', '06_lateral_plant_back_zoom'],
  },
  javelin: {
    what: 'Body position at impact. The body is a javelin stuck in the ground after it lands: the plant foot is the tip driven into the ground, and the body is the straight, rigid shaft angled back from it.',
    why: 'The Javelin puts the body back behind the ball. A steeper Javelin brakes the plant leg more, while the kicking side keeps moving forward, creating a natural pivot. It also creates an upswing through contact and the follow-through.',
    lookFor: 'At impact, shoulder, hip and plant knee form one straight diagonal line leaning back, with the head behind the ball. There\'s no bend at the waist, so the shaft is rigid.',
    faults: [
      'Upright at contact, with the head stacked over the ball and no lean back',
      'Head or chest ahead of the ball (lunging over it)',
      'Bent shaft: folding at the waist or the hip popping out of line',
      'Plant knee caving or collapsing',
    ],
    photos: ['07_javelin_side_wide', '07_javelin_side_zoom'],
  },
  highLeg: {
    what: 'The kicking leg continuing up and through after contact.',
    why: 'It comes naturally from a good javelin, good timing and forced forward momentum. Body and leg kick the ball together as teammates.',
    lookFor: 'A full follow through that continues through the ball, through the inside panel toward about 1 o\'clock (right-footed; about 11 o\'clock left-footed), in the same general direction as the approach, with the torso tall and the plant side firm. Swing direction is a swing cue, not aiming.',
    faults: [
      'Short or cut-off follow through',
      'Torso folding forward to meet the leg instead of staying tall',
      'The swing wrapping across the body or flaring out wide',
      'Falling off to the side',
    ],
    photos: ['08_follow_high_leg_side_wide', '08_follow_high_leg_back'],
  },
  skipDirection: {
    what: 'The direction from where the plant foot planted to where it lands after the skip, seen from behind.',
    why: 'The leg swings toward about 1 o\'clock, but the plant foot skips straight ahead. A lateral skip to the left (right-footed) is a common fault, usually from an across-body swing.',
    lookFor: 'Right-footed: the plant foot skips straight downfield, roughly parallel to the target line, and generally stays to the left of the target line. Left-footed: mirrored, generally staying to the right of it.',
    faults: [
      'Lateral skip to the left (right-footed), usually from an across-body swing to the left',
      'Drifting sideways or falling off line',
    ],
    photos: ['09_plant_skip_back'],
  },
  skipDistance: {
    what: 'How far the plant foot travels forward from its planted position to where it lands again. Not foot height, total body travel, sideways movement or leg swing distance.',
    why: 'The Plant Foot Skip is a natural result of the coordinated kick, never something to force: the javelin\'s upswing lifts the plant foot off the ground and forward momentum carries it downfield before it lands.',
    lookFor: 'Coach Mike\'s reference is about 18 to 24 inches (1.5 to 2 feet). It is a coaching reference, not a pass/fail line, and more is not always better.',
    faults: [
      'No skip, with the plant foot stuck in place (stopping at the ball)',
      'A short skip, often from interrupted momentum, the javelin, an excessive backswing or the follow through',
      'Hopping backward',
    ],
    photos: ['09_plant_skip_side_wide', '09_plant_skip_side_zoom'],
  },
}

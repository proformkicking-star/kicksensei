// Athlete Lab content, word for word from docs/athlete-lab-content.md (approved by Coach Mike,
// 2026-12-27). Change the wording there first, then here. No AI, nothing here affects scores.

export type SectionId = 'conditioning' | 'strength' | 'mental' | 'recovery' | 'nutrition'

export const SECTIONS: { id: SectionId; label: string; ask: string }[] = [
  { id: 'conditioning', label: 'Conditioning', ask: 'Make me a weekly conditioning plan' },
  { id: 'strength', label: 'Strength', ask: 'Build me a strength routine for kicking' },
  { id: 'mental', label: 'Mental', ask: 'How do I stop worrying about the result and trust my form?' },
  { id: 'recovery', label: 'Recovery', ask: 'Build me a recovery routine' },
  { id: 'nutrition', label: 'Nutrition', ask: 'What should I eat before and after kicking?' },
]

export const ASK_COACH_LABEL = 'Ask Coach about training, recovery or nutrition'

export const PAGE_INTRO = 'Everything off the kick that makes you a better ProForm kicker: conditioning, strength, mental, recovery and nutrition.'

export const SAFETY_NOTE = [
  'Warm up first (light jog, leg swings, walking lunges). Never stretch cold.',
  'Drink water, and take at least one rest day a week.',
  'Learn each exercise with no added weight. An adult or coach should watch younger athletes, especially on box jumps.',
  "Stretch to a mild pull, never pain, and don't bounce.",
  'Stop if anything hurts.',
  'Check with a doctor before starting a new exercise program.',
]

export type Exercise = { name: string; how?: string; why?: string; seeSection?: SectionId; seeText?: string }

// ── 1. Conditioning
export const CONDITIONING_INTRO = "Every drill is done with a TALL BODY, even at the start of each sprint. Pull yourself forward with your hamstrings and glutes; don't lean and push."

export const SPRINTS: Exercise & { plan: string; weeks: [string, number, number, number][]; continueText: string } = {
  name: 'Sprints (most important)',
  how: '100, 60 and 40-yard sprints after every kicking practice, staying tall the whole way. Rest 60 seconds or more between sprints.',
  plan: 'Week 1 = 4 x 100s, 4 x 60s, 4 x 40s. Add 1 of each per week. 40s stop at 4, 60s stop at 6, 100s keep growing until the total reaches 30 sprints.',
  weeks: [['Week 1', 4, 4, 4], ['Week 2', 5, 5, 4], ['Week 3', 6, 6, 4], ['Week 4', 7, 6, 4], ['Week 5', 8, 6, 4]],
  continueText: '...continue adding one 100 per week until 30 total (20 / 6 / 4).',
  why: 'trains fast-twitch muscles for the short burst of power in a kick, and running tall.',
}

export const CONDITIONING: Exercise[] = [
  { name: 'Stadium steps', how: 'use the smaller steps, short and quick, 40 steps per set. Walk down slowly.', why: 'quick, light feet and fast-twitch power.' },
  { name: 'Hill sprints (if no stadium)', how: 'a gradual, safe hill (grass or street). 20-40 yards uphill, 10-20 sets. Short quick steps, upright body.', why: 'pulling forward with a tall body.' },
  { name: 'Plyo box jumps', how: "pick a box height that is safe for your level. From the ground, a short quick two-foot hop toward the box, then a quick burst up onto it. Step down, don't jump down. 20 reps.", why: 'explosive hamstrings, glutes and quads working together.' },
  { name: 'Agility ladder', how: 'mostly forward agility drills; only a few sideways ones.', why: 'ProForm moves forward, not sideways.' },
]

// ── 2. Strength
export const STRENGTH_APPROACH = {
  title: 'How to approach your workouts',
  intro: 'Every workout here trains the muscles that make the ProForm kick work. Approach them the same way you learn the kick, in three stages:',
  stages: [
    "Understand it: close your eyes and picture yourself in the ProForm approach, staying tall, making contact and finishing. Then picture the muscles doing it. In the approach it's mainly the hamstrings, quads and hip flexors. Are they pulling or pushing you forward? Helping your balance? Fast, explosive movements or slow, steady ones?",
    'Train it: now train those muscles with exercises that copy how they move in the kick.',
    'Trust it: as those muscles get stronger and more flexible, the kick feels easier and more natural, and the movement becomes automatic.',
  ],
  example: 'Example, a long jumper: she figured out that speed and explosive power would help her jump further (understand it). She did speed training, explosive jumps and fast resistance-band work (train it). Over time she got faster and her muscles worked more efficiently, so her jump felt more natural and went further (trust it).',
}
export const STRENGTH_NOTE = "if you're new to these exercises, use no added weight until your muscles are used to the movements. Sets and reps depend on your ability."

export const STRENGTH: Exercise[] = [
  { name: 'Sled pulling (hill running is a good substitute)', how: 'pull the sled forward with a tall body.', why: 'builds the forward pull of the hamstrings on every step, instead of leaning forward and pushing.' },
  { name: 'Hip-flexor raises', how: 'resistance band preferred. Quick, explosive lifts.', why: 'the hip-flexor pull that brings the kicking foot forward early off the touch step.' },
  { name: 'Box jumps', seeSection: 'conditioning', seeText: 'See Conditioning.' },
  { name: 'Split squats', how: 'weight optional. Keep the upper body controlled and smooth the whole time.', why: 'single-leg balance, weight distribution and strength.' },
]

// ── 3. Mental
export const MENTAL_RESULT = {
  title: 'Stop being a result-driven kicker',
  intro: 'Kicking is cause and effect. The form is the cause; where the ball goes is the effect. The effect depends on the cause, so the cause gets your focus.',
  points: [
    'The form is the intention. Many kickers never kick without a target, so they learn to steer the ball and make the kick athletically.',
    'Who cares where the ball goes? Caring about the result adds pressure and keeps your mind on the consequence instead of the form.',
    'Careless confidence: care less about the result and more about the process that gives you the result.',
    'Visualize the form, not the ball flight: picture yourself staying tall, planting wide, swinging through the inside panel and finishing.',
    'Avoid result-driven drills: the light pole challenge, sideline kicks, the single upright challenge and 50-yard one-step field goals all teach steering.',
  ],
}

export const MENTAL_STAGES = {
  title: 'How a skill becomes automatic (three stages)',
  stages: [
    'Understand it: picture the ProForm kick in your mind, then picture the muscles doing it. Are they pulling or pushing? Stabilizing your balance? Fast or slow movements?',
    'Train it: practise the movement and train those muscles, using feedback to improve.',
    'Trust it: the motion becomes automatic and needs little or no thought.',
  ],
  closing: 'Structure, then form, then feel.',
}

// ── 4. Recovery
export const FLEXIBILITY = {
  title: 'Flexibility',
  text: "Flexibility is range of motion in your joints, not touching your toes. It improves mobility, posture and coordination, lowers the risk of injury and soreness, and relaxes the mind. It's very low risk when done gently.",
  when: 'When to stretch: an active warm-up before kicking (light jog, leg swings, walking lunges); the held stretches below after practice or on off days.',
}

export const PROFORM_STRETCHES: { name: string; dose: string; how: string }[] = [
  { name: 'Hamstring and groin', dose: '30 sec x 3 (middle)', how: 'Feet wide apart, legs not turning in. Inhale, then reach forward as you exhale.' },
  { name: 'Hamstring and lower back', dose: '30 sec x 3 each side', how: 'Sit tall, feet wide. Reach to one foot with the same-side hand, then reach over your head with the other hand to the same foot. Keep breathing.' },
  { name: 'Glute', dose: '30 sec x 3 each leg', how: 'Sit with straight legs, cross one foot over the opposite knee, turn the torso the other way and press against the bent knee.' },
  { name: 'Hip', dose: '30 sec x 3 each leg', how: 'One knee down, front knee at 90 degrees, back leg straight. Hands beside the front foot; lift the back knee.' },
  { name: 'Hip-flexor lifts', dose: '10 lifts x 3 each leg', how: 'Sit with straight legs, hold one knee to the chest, keep the upper body still, and lift the straight leg without resting it until all 10 are done.' },
]

export const SPLITS = {
  title: 'The Splits: a ProForm goal',
  intro: 'Coach Mike counts the splits among the most important flexibility goals for a kicker. There are three:',
  splits: [
    'Middle split (straddle): face forward and slide both legs straight out to the sides. Stretches the groin and inner thighs.',
    'Right split: hips and body turned right, right leg in front, left leg behind. Stretches the right hamstring and the left hip flexor. Torso tall and vertical.',
    'Left split: the same, turned left. Stretches the left hamstring and the right hip flexor. Torso tall and vertical.',
  ],
  goal: 'The goal is to get all the way to the ground on all three.',
  quote: 'If I can do it, anybody can do it.',
  story: 'It took Coach Mike close to 6 months to get near the ground, and during his NFL career he kept all three splits down to the floor for years.',
  how: "warm up first. Go down slowly to a mild pull, never pain, and don't bounce. Use your hands or blocks for support. Stay tall in the right and left splits. Hold each split 30 sec x 3, a little every day. Progress takes months, not days.",
}

export const OTHER_RECOVERY = [
  'Stretching in a pool.',
  'Ice baths: about 10-15 minutes, with an adult nearby.',
  'Trigger point release.',
  'Foam rolling.',
]

// ── 5. Nutrition
export const NUTRITION_INTRO = 'Food first, simple and safe. For a personal plan, see a doctor or a registered sports dietitian.'

export const NUTRITION: { title: string; text: string; examples?: string; link?: { label: string; url: string } }[] = [
  { title: 'Carbs are fuel', text: "carbs give the energy for sprints, box jumps and kicks. Don't train hungry.", examples: 'Rice, pasta, potatoes, oatmeal, whole-grain bread, fruit' },
  { title: 'Protein builds and repairs', text: "spread it through the day, some at every meal and most snacks. A balanced diet covers an athlete's needs.", examples: 'Chicken, turkey, fish, lean beef, eggs, milk, yogurt, cheese, beans, nuts' },
  { title: 'Fruits and vegetables', text: 'at every meal, for vitamins, recovery and staying healthy all season.', examples: 'Berries, bananas, apples, carrots, leafy greens' },
  { title: 'Calcium, vitamin D, iron', text: 'extra important for athletes, for strong bones and energy.', examples: 'Milk, yogurt, cheese; lean meat, eggs, tuna, salmon, leafy greens, fortified cereals' },
  { title: 'Water all day', text: 'carry a water bottle and drink before, during and after practice, and more in heat and humidity. A sports drink only for hard sessions over an hour. No energy drinks or soda before kicking.' },
  { title: '3-4 hours before', text: 'a regular meal with plenty of carbs, some protein, low in fat.', examples: 'Chicken, rice and fruit; eggs, toast and a banana' },
  { title: 'Last hour or so', text: 'a light, easy snack.', examples: 'Banana, crackers, granola bar' },
  { title: 'Skip before practice', text: 'greasy, fried food and heavy desserts leave you slow and tired.', examples: 'Fries, pizza' },
  { title: 'After', text: 'carbs plus some protein to recover.', examples: 'Chocolate milk, a turkey sandwich, yogurt and fruit' },
  { title: 'Sideline fuel', text: "kickers wait a long time between kicks, then need a sudden burst. Keep water and small snacks in your bag so you're ready in the fourth quarter.", examples: 'Fruit, granola bar' },
  { title: 'Morning sessions', text: "eat something first, even if it's small.", examples: 'Toast with peanut butter, a banana' },
  { title: 'Loose muscles', text: 'good hydration helps muscles stay loose for stretching and the splits.' },
  { title: 'Supplements', text: "food comes first. Many products don't live up to their claims. Talk with a doctor before trying any.", link: { label: "Coach Mike's supplements (Three International)", url: 'https://mikehollis.threeinternational.com/en' } },
]

/** Shown right after each product link (Coach Mike earns from purchases through both). */
export const PRODUCT_LINK_DISCLOSURE = 'Disclosure: Coach Mike earns money from purchases made through this link. Talk with a parent and a doctor before trying any supplement or shake.'

export const NUTRITION_SOURCES = [
  { label: 'AAP, Nutrition and Supplement Use', url: 'https://healthychildren.org/English/healthy-living/nutrition/Pages/Nutrition-and-Supplement-Use.aspx' },
  { label: 'KidsHealth, Feeding Your Child Athlete', url: 'https://kidshealth.org/en/parents/feed-child-athlete.html' },
  { label: 'Academy of Nutrition and Dietetics, Gameday Nutrition Tips', url: 'https://www.eatright.org/fitness/sports-and-performance/tips-for-athletes/gameday-nutrition-tips-for-young-athletes' },
]

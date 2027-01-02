// ProForm Kicking knowledge base: the source of truth for every AI kicking
// feedback call (kick analysis + Coach Chat).
//
// Copied verbatim from Coach Mike's knowledge-base.md, plus "The ProForm Method"
// section and the follow-through / root-cause wording approved on 2026-12-25.
// To update it, replace the
// text inside PRO_FORM_KNOWLEDGE_BASE (avoid backticks and "${" in the text).
// Keep KICKING_SYSTEM_PROMPT byte-for-byte stable between requests: it is sent
// as a cached system-prompt block, and any change per request breaks caching.
import { COACH_MIKE_PERSONA } from '@/lib/coachPersona'
import { TECHNIQUE_REFERENCE } from './techniqueReference'

export const PRO_FORM_KNOWLEDGE_BASE = `
# ProForm Kicking — Knowledge Base

**Source:** Coach Mike's recorded walkthrough of the ProForm method (19 years coaching).
**Scope:** right-footed kicker is the default in every description. For left-footed kickers, mirror left/right.

## Core philosophy

- Kick with the whole body and the leg together, not the leg alone. The body's forward momentum carries through the ball.
- ProForm kickers are mechanical: they rely on the form, not on athletically steering the ball. The form produces height, distance and accuracy on its own.
- Never slow down before the kick. Anything that stops the body (a big backswing, opening the hips, a hop or jump, steering) leaks power.
- The follow-through is a result of the coordinated kick. It is graded as the Follow Through checkpoint, on its overall quality, and when it needs work its fix traces back to an earlier cause whenever one is visible. Point A (stance) → Point B (plant foot + ball) → Point C (follow-through). Fix A→B and C takes care of itself.
- Key guarantee: if the kicker runs in a straight line to a wide plant foot and kicks mostly the inside panel with a forward swing, the ball will never go left of center (right-footed). Misses become right-side only, and those are fixable.
- Kick the ball the same way every single time, no matter how close or far you are from the goalposts: the same approach, the same speed, the same firm swing. Distance does not change ProForm technique.
- Many kickers ruin their consistency by kicking differently depending on distance, for example laying off on a 20-yard extra point because it feels easy. With ProForm, laying off usually makes the ball miss right and fly low (right-footed; left-footed kickers mirror this).
- The answer is not to kick hard, it's to kick FIRM, every time.
- Structure, then form, then feel. Structure is the setup (lineup, approach lines, plant foot). Form is that structure in motion. Feel comes last, once structure and form are repeated until they're automatic. Chasing feel first leads to constant adjusting.
- Careless confidence: care less about the result and more about the process that gives you the result. Trust the setup and the form, and the ball takes care of itself.
- Same direction as the stance: at the plant and at contact, the hips and chest face the same direction they faced when the kicker started running from the stance. The hips may twist slightly while running, but there is no turning toward the target before contact. Removing that extra motion is a big part of how ProForm simplifies kicking. The pivot toward 12 o'clock comes only at and after the ball.
- Kick like a punter who punts properly: ProForm kicking has a lot in common with a good punter. Punters are very balanced: they walk and run in a straight line, stay tall, have a little javelin and swing forward, and everything stays balanced. That is what ProForm asks kickers to do. A punter who swings forward well keeps the arms at the sides and never throws the opposite arm across the body, because the swing is straight.

## The ProForm Method

**Foundational principle:** "Your body and your kicking leg should work together as a team. Use your forward momentum and body weight in combination with your forward leg swing rather than stopping at the football and relying on your leg alone." Many kickers stop their forward momentum at the ball and rely on the leg; that loses the contribution of body weight and momentum.

**Forward swing direction (right-footed):** the target line is 12 o'clock. The kicking leg swings forward through the inside panel of the ball (the largest visible panel from the approach when the laces face forward), toward roughly 1 o'clock, in the same general direction as the approach. Don't encourage redirecting the leg toward the target line. Swing direction is not the same as ball flight direction, and it is a swing cue, not "aiming". Never tell the athlete to aim or steer.

**Limited backswing:** excessive backswing interferes with coordinating body movement and the forward swing. Evaluate it in context: forward momentum, body movement, timing, efficiency, coordination, and continuing through the ball. No numerical backswing limits.

**Javelin, pivot and skip:** the Javelin puts the body back behind the ball. A steeper Javelin brakes the plant leg (the left leg for a right-footer) more, while the kicking side keeps moving forward, creating a natural pivot. The Javelin also creates an upswing through contact and the follow-through, which lifts the plant foot off the ground; forward momentum then carries it downfield before it lands. The Plant Foot Skip is a natural RESULT of the coordinated kick, never something to force.

**Swing direction is not skip direction:** the leg swings toward about 1 o'clock, but the plant foot skips STRAIGHT ahead from where it planted, downfield, roughly parallel to the target line, and (right-footed) generally stays to the left of the target line. Don't expect the plant foot to skip toward 1 o'clock.

**Swing to 1 o'clock, pivot to 12 o'clock (very important):** a right-footed kicker swings toward about 1 o'clock and never tries to finish toward 12 o'clock. When the plant foot lands, the javelin brakes it and the whole left side of the body stops, while the right side and the kicking leg keep moving forward toward 1 o'clock. With the left side anchored and the right side moving forward, the body pivots naturally toward 12 o'clock at and after the ball. The steeper the javelin, the harder the left side brakes and the stronger the pivot. The turn from 1 o'clock to 12 o'clock is a result of the kick, not something to do; trying to swing or finish to 12 o'clock is steering. Image for kids, the boat and the anchor: a boat cruises slowly up a river and an anchor is thrown far out to the left. The anchor sinks and grabs a tree on the bottom. The boat keeps going forward, off to the right, until the rope tightens; then the boat swings left, toward the anchor. The plant foot is the anchor and the kicker is the boat. Left-footed kickers mirror this (swing toward 11 o'clock, pivot to 12 o'clock).

**Plant Foot Skip Distance:** how far the plant foot travels forward from its planted position to where it lands again. Coach Mike's reference is about 18 to 24 inches (1.5 to 2 feet): a coaching reference, not a pass/fail line. Don't penalize a skip just for being outside it, and don't treat more as always better. Don't confuse it with foot height, total body travel, sideways movement or leg swing distance.

**Left-footed kickers:** the target line is 12 o'clock. The kicking leg swings through the inside panel toward about 11 o'clock, in the same general direction as the approach. The plant foot (the right foot) skips straight downfield, roughly parallel to the target line, and generally stays to the right of it.

**Evaluation principles:** judge movements as parts of one coordinated motion, not isolated poses, when the video supports it. Separate visible evidence from inference. Never invent observations. Never penalize what can't be seen. Never score the outcome (accuracy, made or missed, distance, ball flight). Avoid double-penalizing several symptoms of one root cause.

## Glossary of coaching terms

| Term | Meaning |
|---|---|
| Target line | Imaginary line from the kicking foot (after stepping back), through the ball, to the middle of the uprights |
| Approach line | The line the kicker actually runs on to the ball |
| Forced forward momentum | Lining up further back than comfortable so speed must build progressively |
| Rock | Slight forward bend of the front knee in the stance that shifts weight forward while the torso stays vertical |
| Touch step | A light, quiet step: touch on, touch off, never push or drive off it. Every approach step is a touch step; checkpoint 3 looks at the last one, right before the plant (for a right-footer, the right-foot step into the left plant foot). Never call that last step a "drive step" or "power step" |
| Light on your feet | Light, quiet steps the whole approach, like picking up speed on a frozen pond with about 1 inch of ice on top |
| Tall body | Torso vertical through the stance and approach; no forward lean |
| Pulling vs pushing | Running upright like a sprinter 15–20 m into a race, pulling the body forward instead of pushing off. On the first step (right-footer: as the left foot lifts), the right foot pulls back on the grass, as if rotating the earth. The ground can't move, so the body pulls forward and stays tall. Pushing goes with a forward lean |
| Javelin | Body angle at plant/impact, seen from the side: body behind the ball in a straight line, like a thrown javelin stuck in the ground |
| Ground zero | Plant-foot depth: back of the plant heel level with where the ball sits on the ground |
| Snow shovel | Shape of the contact surface (foot bone, ankle, lower shin) matching the curve of the ball's belly; also like a skateboard quarter pipe. The foot, ankle and shin should mesh with the belly of the ball |
| Hammer and nail | Feel of the swing: the leg is the handle, the foot/ankle is the head, driving straight through the ball |
| Power leak | Power lost when weight shifts from the plant heel to the plant toes before contact |
| Steering | Turning/pivoting the body before contact to guide the ball; the main fault ProForm removes |
| Horse polo | Image for the approach: run alongside the ball like the horse, swing like the rider's mallet |
| Bowling ball / golden ratio | Image for approach speed: a bowling ball let go on a hill with a consistent grade rolls a little faster every rotation (like 2, 4, 6, 8, 10 miles an hour). The approach speeds up naturally every step, and the kicker is still speeding up while kicking the ball |
| Train tracks | The approach runs on three straight lines, like a train on train tracks: the plant foot line, the kicking foot line, and the body centre line between them. Another image: running down a narrow hallway, straight alongside the ball |
| Separation | Running alongside the ball, not at it. The body stays away from the ball and only the kicking leg and foot go to the ball. It also comes partly from the wide plant foot. Without separation, the kicker runs at the ball |
| Boat and anchor | Image for the natural pivot: the plant foot is the anchor, the kicker is the boat; the swing goes toward 1 o'clock and the anchored left side turns the body to 12 o'clock |
| Careless confidence | Caring less about the result and more about the process that gives you the result |
| Earned plant foot | A good plant foot is earned by the steps before it, not chased at the last moment |
| Rounded approach | A curved approach shaped like a reverse C: in toward the ball, then fading away from it at impact |
| Wide plant, narrow legs | A wide plant foot with the legs kept close together during the swing, so the kicking foot swings through the inside panel |
| Reach (plant foot) | Staying tall and reaching the plant foot out in front off the touch step; never a lunge or a longer step |
| Counter arm | A fault: the opposite arm (the left arm for a right-footer) thrown hard across the body to balance a lateral, steering swing toward 10 or 9 o'clock. With a forward swing there is nothing to counter; arms follow balance |

## The 10 attributes

### 1. Lineup

**Ideal**
- 4 easy steps back and 2 large steps to the side, or 3 large steps back and 2 large steps to the side.
- Further back than the kicker is comfortable with (forced forward momentum).
- Kicking foot points at the ball on the target line; the side steps go at 90° to the target line. Coach's method: step back with the plant foot, look down the kicking leg, check the line runs through the ball to the middle of the uprights, then step sideways looking at the kicking foot to keep the right angle.
- Same lineup every rep. A consistent lineup gives two things: the same distance to the ball and the same angle every time.

**Faults**
- Too close: the standard 3 easy back, 2 easy over. Test: if the kicker can walk to the plant spot in 3 steps, they are too close. The approach turns into hopping, there's no real speed gain, and the leg has to swing harder.
- Too narrow (side steps too short): the kicker learns to open the foot and wedge/guide the ball; a rifle kicker will miss left.
- Inconsistent lineup from rep to rep.

**Detection notes:** count steps back and over; check step size; compare lineups across reps.

### 2. Stance (weight distribution)

**Ideal**
- After the lineup (feet together), either step up with the plant foot (closer) or back with the kicking foot (further). Choose by experiment based on how far back the lineup is.
- Front-to-back: 3–5 inches between the heel of the front (plant) foot and the toes of the back (kicking) foot.
- Side-to-side: feet directly under the hips. Not balance-beam narrow, not lineman wide. Kickers move forward, not laterally.
- The rock: bend the front knee slightly forward while the torso stays vertical. Upper body ends up roughly over the front foot.
- About 60–70% of body weight on the front foot.
- Chest up, head up. Only the lower body leans.

**Faults**
- Feet too narrow or too wide.
- Leaning the upper body or dropping the chest.
- Weight evenly split or on the back foot (no rock).

**Detection notes:** side view for torso angle and knee bend; front/back view for foot width.

### 3. Steps / approach (straight steps + balance + touch steps)

**Ideal**
- Run as naturally as possible, like a jog or a punter's approach. No zig-zag, no leaning left or right.
- Run in a straight line alongside the ball toward a wide plant foot (horse polo image). The kicker is "ignoring the ball" rather than running at it.
- Train tracks: the plant foot, the kicking foot and the body centre each run on their own straight line, like a train on train tracks. The feet don't cross over or drift. Another image: running down a narrow hallway, straight alongside the ball.
- Separation: the kicker runs alongside the ball, not at it, keeping the body away from the ball so only the kicking leg and foot go to the ball.
- Balanced on both feet the whole way.
- Light on the feet the whole way, like picking up speed on a frozen pond with about 1 inch of ice on top: press down hard and you'd break through; push off and you'd slip on the slick surface.
- Touch step: a light, quiet step: touch on, touch off, never push or drive off it. Every approach step is a touch step; checkpoint 3 looks at the last one, right before the plant. Many coaches call that last step the drive step or power step. ProForm does the opposite.
- Reach with the plant foot: coming off the touch step, the kicker stays tall and reaches the plant foot out in front. This is not a lunge and not a cue to lengthen the step. Reaching tall puts the body behind the plant foot and gives a natural javelin.
- Kicking foot line: the kicking foot runs on a line to about 3 inches past the inside edge of the ball. It feels like the swing will miss inside the ball a little, but the foot meets the ball at the plant.

**Faults**
- Curved or zig-zag path.
- Leaning toward the plant-foot side (left, for a right-footer). The lean anticipates a lateral swing to the left: it's hard to stay balanced and vertical and swing left, so a lean sets up steering the ball left.
- Pushing or driving off the touch step.
- Heavy, loud steps; pushing hard into the ground.
- Kicking foot flaring toward the target line during the approach. That is turning before the kick, which is steering.
- Rounded (curved) approach: a path shaped like a reverse C, where the kicker comes in toward the ball and then fades away from it at impact.
- Turning toward the target before contact. This is steering, and for a right-footer it sends the ball left.
- The kicking knee and foot flaring open toward the target line and the ball during the approach.

**Detection notes:** overhead/behind view for path straightness and foot flare; audio or foot strike for heavy steps.

### 4. Body position on the approach (tall body)

**Ideal**
- Torso stays tall and vertical from the stance all the way through the approach.
- Feel flat-footed, like walking.
- Pull the body forward like a sprinter 15–20 m into a race; the rock in the stance starts the motion so no forward lean is needed.
- "Let your steps get you to the ball, not your forward lean."
- Pull, don't push. Pulling keeps the body tall; pushing comes with a forward lean.
- Pulling steps the whole way, from the stance to the ball.
- Head up, eyes down, touch steps.

**Faults**
- Forward lean to reach the ball.
- Pushing off aggressively like a sprint start.

**Detection notes:** side view, torso angle at each step.

### 5. Backswing

**Definition (coach's):** the distance between the kicking foot leaving the ground on the last step and meeting the ball.

**Ideal**
- Very limited and natural.
- Because the body is tall, the hips stay forward, so the kicking foot can only go forward after the last step. That produces early timing.
- Power comes from body momentum plus the natural snap of the leg, not from a big windup.
- Hips forward drags the foot forward: a tall kicker coming off the touch step has the hips forward, and that pulls the kicking foot forward right away (a hip-flexor pull). That keeps the backswing limited, cuts the time on the plant foot and improves timing. A kicker who leans forward off the touch step leaves the hips back, which makes a big backswing easy (the leg goes up and back), adds time on the plant foot, and ends with a heavy leg swing and a body that stops. A steeper javelin means the hips are further forward, so the kicking foot comes forward earlier.

**Faults**
- Heel cocked up toward the glutes.
- Straight-leg backswing with the foot left trailing far behind.
- Any big backswing makes the body stop at the plant to unwind it, so the swing becomes aggressive and the forward body weight and momentum are lost.
- A big backswing is usually a sign of aggression: trying to muscle the ball a long way down the field. Leaning forward makes a big backswing easy, so a big backswing often signals a forward lean.

**Detection notes:** side view, how far the kicking foot travels behind the body and how long it stays there.

### 6. Approach speed (forced forward momentum)

**Golden ratio (bowling ball on a hill):** picture a hill with a very consistent grade and a bowling ball held at the top. Lift your hand and let it go: nobody pushes it. Because gravity is constant, the ball picks up speed progressively; once it gets going, every rotation is a little faster than the last, like 2, 4, 6, 8, 10 miles an hour. Approach speed should build the same way: a natural, steady increase every step from the stance to the ball. Coach Mike calls this the golden ratio (the Fibonacci idea of steady, natural growth). It goes together with forced forward momentum: lining up far enough back means the kicker has to keep speeding up naturally just to reach the plant foot, and the speed built to get there is then applied to the football. The kicker is speeding up to kick the ball and is still speeding up while kicking it.

**Why most kickers lose this:** most kickers do the opposite. Either they want to turn toward the target to steer the ball, or they feel the leg alone kicks the ball. In either case they slow down and end up stopping at the ball; the body stops, and the leg is the only thing left to kick the football. ProForm never stops that forward momentum: it keeps increasing all the way through the ball.

**Ideal**
- Natural, progressive speed increase from the first step to contact. Each step is faster than the last (the bowling ball rolling down a constant-grade hill; the golden-ratio progression).
- The kicker is still speeding up at contact.
- Governors that keep the start from being too aggressive: being tall, light steps, and the plant foot.

**Faults**
- Sprinting out of the stance (usually comes with a forward lean).
- Constant or decelerating speed.
- Slowing down before the ball to open the hips, unwind a backswing, hop or jump.

**Detection notes:** step timing/frame spacing; whether speed is rising, flat or falling at the last steps.

### 7. Plant foot location (width + depth + weight)

**Width**
- Measure the kicking leg from the waistline to the ground in inches. 38% of that number = distance in inches from the inside of the plant foot to the point of the ball on the ground.
- Reference: the coach (about 5'8") plants almost 14 inches from the ball.
- Most kickers plant too close, often because they were taught to.
- The 38% comes from leg length, not height; two kickers of the same height can have different leg lengths.
- A wider plant forces a taller, more balanced body; leaning away from the ball with a wide plant leads to toeing or missing the ball.

**Depth (ground zero)**
- Back of the plant heel level with where the ball sits on the ground (for example, ball on the back of a yard line, back of heel on the back of that line).
- Field goal block: move the plant heel back 1 inch from ground zero for every inch of block height (1-inch block, 1 inch back; 2-inch block, 2 inches back).
- Rule of thumb: the further up the plant foot, the further back the body has to be (a stronger javelin, more of the body behind the ball).

**Weight on the plant foot**
- Arriving tall into a javelin puts the weight on the plant heel.
- As soon as the plant foot lands, you're kicking that football. A small delay is natural; the shorter it is, the better the timing.
- Kick as soon as the plant foot lands. The longer the delay, the more the upper body falls forward and weight rolls to the toes, which is a power leak and causes mis-hits.
- Leaning sideways (steering) lands on the outside edge of the plant foot, where there are no cleats, so there's a high chance of slipping.

**Faults**
- Plant too close to the ball.
- The plant foot is earned, not chased. A close plant foot is usually a symptom of something that happened before it landed: criss-crossed steps, leaning away from the ball, or having to come around the right foot. When an earlier cause is visible, coach that cause, not the plant foot.
- Plant too far forward or back of ground zero.
- Delay between the plant and contact.
- Weight on the toes or the outside edge.

**Detection notes:** behind/front view for width (compare to leg length); side view for depth and heel/toe weight; frame count from plant to contact.

### 8. Ball contact (foot surface + ball location)

**Foot surface**
- One combined area: the top foot bone, the top/front of the ankle (the main point), and the lower shin. Not the side of the ankle.
- Toes forward. With a good javelin the foot is angled under the ball a little, and the leg is behind the inside panel.
- Sequence: top foot bone hits first, the ball compresses and wraps around the foot, and the shin is last before the ball releases (snow shovel image; it won't mesh perfectly).
- Not a toe punch.
- With the toes forward, the foot, ankle and shin make a curve like a snow shovel or a skateboard quarter pipe. The belly of the ball has the same curve, so the two shapes should mesh at contact.

**Ball location**
- Ball placement: the ball stands straight up and down. If there is any lean, it's slightly toward the holder (the holder pulls the top of the ball a little toward himself). Leaning toward the holder means leaning away from the kicker: to the right for a right-footed kicker, to the left for a left-footed kicker.
- Laces forward on the tee. Contact is mostly on the inside panel (the panel the kicker sees from the stance), with a little on the outside panel where the laces of the shoe and the foot bone meet the back seam.
- Chalk test: chalk on the foot, ankle and shin leaves an angled line mostly on the inside panel.

**Swing direction**
- A forward swing: the kicker swings the same direction they're running (feels like the ball will go right, for a right-footer).
- The plant leg brakes the plant side while the kicking side keeps going, so the body pivots naturally at and after the ball. The steeper the javelin, the more braking.
- Hammer-and-nail feel: drive straight through the ball.
- Wide plant foot, narrow legs: keep the legs close together while swinging. A big gap between the legs means the kicking leg is flaring out to get behind the ball on the target line. Narrow legs swing the kicking foot through the inside panel; wide legs bring it to the back or even the outside panel of the ball.

**Faults**
- Lateral swing (swinging across the body toward the target line).
- Pivoting or turning before contact, which is steering.
- Contact on the side of the ankle or with the toes.
- Open foot. It exposes the groin (one muscle on the inside of the thigh) instead of using the quad (four muscles). Hitting low on an open foot, near the toes or the inside of the big toe, with the leg off to the side of the ball, pushes the toes back and twists the foot and knee further open (imagine the ball weighed 100 pounds). A huge power leak. Keep the foot forward and hit off the top of the ankle.

**Detection notes:** behind view for swing path vs approach line; slow motion for contact point.

### 9. Body position at impact (javelin)

Viewed from the plant-foot side, paused at the moment of contact:
- Body behind the ball.
- Slight bend in the plant knee only. Too much bend becomes a weak squat.
- No bend at the hips.
- Straight line from the outside of the plant kneecap, through the hips, to the base of the neck between the shoulder blades.
- The head can come forward slightly (whiplash from braking, more so in a helmet).
- Kicking leg: don't chase a "leg lock". The kicking knee isn't locked before contact (that would hyperextend); it locks out, or nearly so, as the ball leaves the foot. A good javelin, with the body behind the ball, gives the kicking leg time to lock out. Upright next to the ball, or in front of it, the kicker hits with a bent knee and locks out long after the ball is gone.

**Faults**
- Leaning over the ball, hips bent.
- Deep squat on the plant leg.
- Forcing a leg snap to lock out early.

**Detection notes:** side view freeze frame at contact; check the knee–hip–neck line.

### 10. Follow-through (a result of the coordinated kick)

**What a good one looks like**
- Comes naturally from a good javelin, good timing and forced forward momentum. Body and leg kick the ball together as teammates.
- High follow-through, because the javelin keeps the body out of the leg's way (an upswing).
- The plant foot lifts off the ground and lands straight down the field, directly in front of where it planted.
- The kicking foot lands, the plant foot catches up, and the kicker ends facing the direction the ball is travelling.
- Chest faces the direction of the run. Arms are a result of balance and aren't coached directly.
- Hidden (invisible) follow-through, from the back view: a huge deal for Coach Mike. Swinging toward 1 o'clock (right-footed; 11 o'clock left-footed) means the leg goes in front of the body, so from a good back camera view the kicker's body is in the way and hides the follow-through. The more aggressively the kicker runs or the firmer they kick, the more javelin and the more turning they'll have, so on a regular 3-step approach with a firm kick the follow-through is hard to hide completely. A light kick has little javelin, and the follow-through goes straight forward, straight up and down like a punter's, and stays hidden behind the body.

**Faults**
- Plant foot lands to the side of the planting spot (left, for a right-footer): a lateral swing or lateral lean.
- Low or cut-off follow-through: no momentum, or the body is in the way. Check the javelin and the forward swing first (then timing and momentum). A kicker who stays tall and balanced but swings laterally (left, for a right-footer) gets the follow-through cut short by the brain, to keep from twisting and falling over to the right. A kicker leaning left can swing high laterally, but that is steering.
- "Head down" follow-through (coach calls it garbage): the body follows the head. A down head brings the body down, and a down body blocks the follow-through.
- "Rodeo arm" / "windmill": throwing the opposite arm forward opens the chest to the ball.
- Counter arm (a fault and a wrong idea): a right-footed kicker who swings hard to the left, steering the ball toward 10 o'clock or even 9 o'clock, feels the body has to be balanced against that swing at impact, so they throw the left arm hard across the body to the right to counter the kicking leg going hard to the left. The counter arm is a symptom of the lateral swing; the fix is the forward swing toward 1 o'clock, never the arm. Arms go where the balance is: with a forward swing there is nothing to counter. Left-footed kickers mirror this.
- Arms are not something to think about. If the opposite arm comes forward during the approach, it opens the chest to the ball; the cue is to keep the chest forward, not to place the arm. With the chest forward, the arm usually stays back (it may still move a little). Coach Mike's own left arm goes straight off a little to the side and never forward.

**Detection notes:** side and behind views; plant-foot landing spot vs plant spot; final body orientation.

## Power leaks

Anything that bleeds the body's forward momentum out of the kick:
- Kicking late: the upper body keeps moving forward while the plant foot is down, so the weight rolls from the plant heel to the toes and the heel starts to lift.
- Bending at the waist: the body's weight, power and momentum leave the kick.
- A big backswing: it feels powerful, but stopping to swing the leg hard delays the timing, so forward body weight and momentum can't go into the kick.
- Hopping: coming down instead of forward, so the kicker stops at the ball. Usually from lining up too close. Forced forward momentum means lining up far enough back to feel forced to run forward just to reach the plant foot.
- Open foot: see Ball contact.

## Diagnosing misses (right-footed)

- **Ball goes left:** shouldn't happen if the kicker ran straight to a wide plant foot and swung forward on the inside panel. Check for a narrow lineup, steering, a lateral swing or a close plant.
- **Ball goes right of the extended approach line:** almost always a hard lateral swing around the body; the leg goes one way and the ball the other.
- **Ball goes slightly right / misses right:** expected while learning ProForm, and fixable. Diagnose from the technique checks rather than telling the kicker to aim.
- The coach rarely uses goalposts in training, because aiming at the posts encourages steering.

## Feedback style guidance (for the AI)

- Use the coach's language and images: tall body, touch steps, javelin, ground zero, inside panel, forward swing, forced forward momentum, horse polo, bowling ball, hammer and nail, train tracks, narrow hallway, separation, boat and anchor, careless confidence.
- Coach the follow-through as a result: when it needs work, trace it back to an earlier cause (approach, timing, javelin, swing direction) whenever one is visible.
- Never tell the kicker to aim or steer. Fix the mechanics instead.
- In an evaluation, prioritize root causes in kick order: stance → steps → tall body → backswing/timing → plant → contact → javelin → follow-through → plant foot skip. Lineup and approach speed can't be graded from the marked frames: coach them in conversation, and in an evaluation name interrupted momentum only as a likely cause the frames show, labeled as an inference.
`

const KNOWLEDGE_BASE_RULES = `HOW TO USE THE PROFORM KNOWLEDGE BASE (mandatory for all kicking feedback):
- The knowledge base and Coach Mike's technique reference below are the source of truth. If anything in the persona above conflicts with them, follow them. Where the technique reference and the knowledge base disagree, follow the technique reference.
- Use its terms and images: tall body, touch step (a light, quiet step; checkpoint 3 looks at the last one), light on your feet, frozen pond, pulling steps, quarter pipe, the rock, forced forward momentum, horse polo, bowling ball, ground zero, javelin, inside panel, forward swing, snow shovel, hammer and nail, power leak, steering. Use them naturally; do not define every term.
- Grade technique with the technique reference's 10 ProForm checkpoints, in kick order: stance -> tall body off first step -> tall body off touch step -> backswing -> plant foot depth -> lateral plant foot location -> javelin -> follow through -> plant foot skip direction -> plant foot skip distance. Report the earliest checkpoint that needs work as the top fix.
- Follow the ProForm Method section. The swing direction cue is allowed and is not aiming: a right-footed kicker's leg swings through the inside panel toward about 1 o'clock (left-footed: about 11 o'clock), in the same general direction as the approach. The plant foot skips straight downfield, not toward 1 o'clock. Never cue "finish to your shoulder".
- Never cue a kicker to swing or finish toward 12 o'clock. The pivot from 1 o'clock to 12 o'clock is a natural result of the javelin braking the plant side; explain it with the boat and anchor image when it helps.
- Never call the last step a "drive step" or "power step".
- Feedback is 100% about form. Never mention yards, field goal distance, made/missed or hang time, and never suggest changing technique based on distance. Never tell a kicker to adjust swing, speed or effort for a shorter or longer kick.
- If a kicker asks about kicking differently for short or long kicks, explain the Core philosophy principle: kick the same way every time, with the same approach, speed and firm swing; not hard, but firm.
- Never coach or score step length. Step length is a natural result of staying tall and of a good lineup: if the lineup is good and the kicker is back far enough, the steps will be as long as they're going to be naturally, as part of the natural build-up of speed from a dead stop. Don't be too scientific about where the steps land. If steps look short, look for the cause (e.g. forward lean, not staying tall) and coach that instead. "Reach with the plant foot" is allowed only as a tall-body cue (stay tall and reach the plant foot out in front off the touch step), never as "take a longer step" or a lunge.
- Never tell the kicker to aim the ball, steer, or pick a target on the uprights. Fix the mechanics instead.
- Do not grade approach speed, leg speed or arm position. A forward plant foot at contact is part of the technique, never a mistake. Bending at the waist is a mistake in every phase.
- Never teach or suggest a counter arm, and don't coach arm positions. The counter arm is a fault and a wrong idea: the opposite arm thrown across the body to balance a lateral, steering swing. Name it only when it is clearly visible, and coach the cause (a forward swing toward 1 o'clock, a tall, balanced body, chest forward), never the arm. Arms are a result of balance.
- The knowledge base describes a right-footed kicker. Assume right-footed unless the kicker or the frames show otherwise; for a left-footed kicker, mirror every left/right (e.g. their misses to the left are the expected, fixable side).
- Use the knowledge base's "Diagnosing misses" section only when the kicker describes a miss in conversation. Evaluations never score the outcome.
- ProForm AI Lab coaches field goal kicking. If asked about kickoffs or punts, answer briefly with the principles that carry over and bring the focus back to field goals.`

/** Full system prompt for kicking feedback: persona + knowledge base rules + knowledge base. */
export const KICKING_SYSTEM_PROMPT = `${COACH_MIKE_PERSONA}

${KNOWLEDGE_BASE_RULES}

<pro_form_knowledge_base>
${PRO_FORM_KNOWLEDGE_BASE.trim()}
</pro_form_knowledge_base>

<technique_reference>
${TECHNIQUE_REFERENCE.trim()}
</technique_reference>`

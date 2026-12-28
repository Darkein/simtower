import type { PaintedPerson, Picture } from '../painted.ts'
import { AUDIENCE_GESTURES, paintChildSpectator, paintSpectator } from './audience.ts'
import { paintSleeper, paintSleeperFromFront, paintSleeperOnFloor } from './bed.ts'
import { paintChild, paintChildAsleep, type ChildFrame } from './childPainter.ts'
import { GESTURES } from './gestures.ts'
import type { Child, Look } from './look.ts'
import { ANCHOR_X, ANCHOR_Y } from './grid.ts'
import { paintAdult } from './painter.ts'
import { ADULTS, CHILDREN } from './people.ts'
import type { Activity } from './postures.ts'
import { repertoireOf } from './repertoire.ts'
import { SURFACE_ANCHOR_Y, childInSwimwear, inSwimwear, isBathing, paintLaps, paintSplash } from './swimmers.ts'

export { spotsOf } from './spots.ts'

type PaintedActivity = PaintedPerson['activities'][string]

const BREATH_MS = 1300

/** The same pictures under a name that the rooms use. */
const SAME_AS: Partial<Record<Activity, string>> = { pullSuitcase: 'walk', sketch: 'paint', sitAngry: 'sulk' }

const CHILD_GESTURES: Record<string, readonly ChildFrame[]> = {
  play: [
    { body: 'stand', legs: 'stand', ms: 200 }, { body: 'play', legs: 'jump', ms: 170 },
    { body: 'play', legs: 'stand', ms: 200 }, { body: 'play', legs: 'jump', ms: 170 },
  ],
  trot: [
    { body: 'walk', legs: 'walk1', ms: 140 }, { body: 'walk', legs: 'walk2', ms: 140 },
    { body: 'walk', legs: 'walk1', ms: 140 }, { body: 'walk', legs: 'walk2', ms: 140 },
  ],
  wait: [{ body: 'stand', legs: 'stand', ms: 1200 }, { body: 'stand', legs: 'stand', isHeadTurned: true, ms: 700 }],
}

const painted = (pictures: Picture[], durations: number[], anchorY = ANCHOR_Y): PaintedActivity => ({ pictures, durations, anchorX: ANCHOR_X, anchorY })

function paintGesture(look: Look, name: string): PaintedActivity {
  const frames = GESTURES[name]
  if (!frames) throw new Error(`No gesture named ${name}`)
  return painted(frames.map((frame) => paintAdult(look, name, frame)), frames.map(({ ms }) => ms))
}

function paintActivity(look: Look, activity: Activity, variant: number): PaintedActivity {
  const breaths = [1, 2] as const
  if (activity === 'sleep') return painted(breaths.map((breath) => paintSleeper(look, breath, variant)), [BREATH_MS, BREATH_MS])
  if (activity === 'sleepFront') return painted(breaths.map((breath) => paintSleeperFromFront(look, breath, variant)), [BREATH_MS, BREATH_MS])
  if (activity === 'sleepOnFloor') return painted(breaths.map((breath) => paintSleeperOnFloor(look, breath, variant)), [BREATH_MS, BREATH_MS])
  const audience = AUDIENCE_GESTURES[activity]
  if (audience) return painted(audience.map((frame) => paintSpectator(look, activity, frame)), audience.map(({ ms }) => ms))
  if (isBathing(activity)) return paintBather(inSwimwear(look, variant), activity)
  return paintGesture(look, SAME_AS[activity] ?? activity)
}

const STROKE_MS = 240

function paintBather(look: Look, activity: Activity): PaintedActivity {
  if (activity === 'laps') return painted([0, 1, 2, 3].map((step) => paintLaps(look, step)), Array<number>(4).fill(STROKE_MS))
  const gesture = paintGesture(look, activity)
  // They stand on the bottom, and the pool gives the height of the water.
  return activity === 'wade' ? { ...gesture, anchorY: SURFACE_ANCHOR_Y } : gesture
}

/** A teenager moves like an adult, but answers to the names of children's games. */
function teenActivities(look: Look): PaintedPerson['activities'] {
  const alias = { play: 'playBall', trot: 'walk', wait: 'calm' }
  const bather = inSwimwear(look, 0)
  return {
    ...Object.fromEntries(Object.entries(alias).map(([activity, gesture]) => [activity, paintGesture(look, gesture)])),
    watchFilm: paintActivity(look, 'watchFilm', 0), watchAside: paintActivity(look, 'watchAside', 0),
    splash: paintGesture(bather, 'float'), playPoolside: paintGesture(bather, 'poolside'),
  }
}

function paintGrownUp(id: string, look: Look, index: number): PaintedPerson {
  const activities = Object.fromEntries(repertoireOf(id, look).map((activity) => [activity, paintActivity(look, activity, index)]))
  if (look.usesWheelchair) activities.walk = activities.wheel
  return { id, group: look.group, isChild: look.isChild ?? false, room: look.room, activities: { ...activities, ...(look.isChild && teenActivities(look)) } }
}

function paintSmallChild(id: string, child: Child): PaintedPerson {
  const paintGame = (look: Child, frames: readonly ChildFrame[]) => painted(frames.map((frame) => paintChild(look, frame)), frames.map(({ ms }) => ms))
  const activities: PaintedPerson['activities'] = Object.fromEntries(Object.entries(CHILD_GESTURES).map(([name, frames]) => [name, paintGame(child, frames)]))
  for (const activity of ['watchFilm', 'watchAside'] as const) {
    const frames = AUDIENCE_GESTURES[activity]!
    activities[activity] = painted(frames.map((frame) => paintChildSpectator(child, frame)), frames.map(({ ms }) => ms))
  }
  const bather = childInSwimwear(child)
  activities.playPoolside = paintGame(bather, CHILD_GESTURES.play)
  activities.splash = painted([paintSplash(bather, true), paintSplash(bather, false)], [420, 700])
  return { id, group: child.group, isChild: true, activities: { ...activities, sleepFront: painted([paintChildAsleep(child, 1), paintChildAsleep(child, 2)], [BREATH_MS, BREATH_MS]), idle: activities.wait, calm: activities.wait, walk: activities.trot } }
}

export function paintPeople(): PaintedPerson[] {
  return [
    ...Object.entries(ADULTS).map(([id, look], index) => paintGrownUp(id, look, index)),
    ...Object.entries(CHILDREN).map(([id, child]) => paintSmallChild(id, child)),
  ]
}

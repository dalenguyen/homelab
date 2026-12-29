// The course: chapters in order. A chapter without lessons shows as "coming soon".
import firstNetwork from './chapters/first-network.js'
import splitNetwork from './chapters/split-network.js'
import keepData from './chapters/keep-data.js'
import reachHome from './chapters/reach-home.js'
import runItDaily from './chapters/run-it-daily.js'

export const chapters = [firstNetwork, splitNetwork, keepData, reachHome, runItDaily]
export const lessons = chapters.flatMap(c => c.lessons)

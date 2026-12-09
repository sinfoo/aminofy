export type ID = string

export interface Subject { id: ID; name: string; color: string; weeklyTargetH: number }
export interface Subtask { id: ID; title: string; done: boolean }
export interface Task {
  id: ID; title: string; subjectId?: ID; priority: 1 | 2 | 3; due?: string
  est: number; pomos: number; status: 'todo' | 'doing' | 'done'; doneAt?: number
  subtasks: Subtask[]; notes: string; repeat: 'none' | 'daily' | 'weekly'; createdAt: number
}
export interface Milestone { id: ID; title: string; due?: string; done: boolean }
export interface Objective {
  id: ID; title: string; subjectId?: ID; deadline: string; why: string
  kind: 'goal' | 'exam' | 'project'; targetHours: number; milestones: Milestone[]
  done: boolean; createdAt: number
}
export interface Ev {
  id: ID; title: string; subjectId?: ID; date: string; start: string; end: string
  repeat: 'none' | 'weekly'; kind: 'class' | 'study' | 'exam' | 'other'; location: string; taskId?: ID; planned?: boolean
}
export interface Session { id: ID; start: number; minutes: number; subjectId?: ID; taskId?: ID; rating?: number; mode: string; distractions: number }
export interface Alarm { id: ID; time: string; label: string; days: number[]; on: boolean; lastFired?: string }
export interface Habit { id: ID; name: string; log: string[] }
export interface Note { id: ID; title: string; body: string; subjectId?: ID; updatedAt: number }
export interface Card { id: ID; deck: string; front: string; back: string; box: number; due: string }
export interface Grade { id: ID; name: string; subjectId?: ID; score: number; max: number; weight: number }
export interface WeeklyReview { id: ID; well: string; block: string; change: string; picks: ID[] }
export interface Journal { id: ID; wins: string; improve: string; mood: number }

export type Phase = 'focus' | 'short' | 'long'
export interface Preset { id: string; name: string; focus: number; short: number; long: number; hint: string }

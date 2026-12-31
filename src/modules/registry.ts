import type { ModuleManifest } from '@/core/modules/types'
import { finance } from './finance/manifest'
import { tasks } from './tasks/manifest'
import { wellbeing } from './wellbeing/manifest'

// Every module of Marqum, in navigation order. Adding a module = one entry here
// (see docs/adding-a-module.md).
export const MODULES: ModuleManifest[] = [tasks, finance, wellbeing]

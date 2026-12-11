export const skills = [
  { name: 'Quick Slash', description: 'A fast greatsword cut.', damage: 55, cooldown: 950, range: 245, windup: 110, recovery: 230, effectSize: 240 },
  { name: 'Guard Break', description: 'Breaks guard for 4s. Follow-up hits deal 35% more damage.', damage: 85, cooldown: 4500, range: 250, windup: 230, recovery: 320, effectSize: 210 },
  { name: 'Pommel Strike', description: 'A close-range hilt strike that stuns for 2s.', damage: 65, cooldown: 5500, range: 155, windup: 155, recovery: 245, effectSize: 175 },
  { name: 'Cleave', description: 'A heavy, wide sweep with extra reach.', damage: 155, cooldown: 7500, range: 295, windup: 340, recovery: 460, effectSize: 345 },
] as const

export const skillIds = [0, 1, 2, 3] as const
export type SkillId = typeof skillIds[number]

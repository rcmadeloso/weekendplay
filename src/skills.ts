export const skills = [
  { name: 'Quick Slash', accent: '#74eee5', description: 'A fast greatsword cut.', damage: 55, cooldown: 950, range: 245, windup: 110, recovery: 230 },
  { name: 'Guard Break', accent: '#eea1fa', description: 'Breaks guard for 4s. Follow-up hits deal 35% more damage.', damage: 85, cooldown: 4500, range: 250, windup: 230, recovery: 320 },
  { name: 'Pommel Strike', accent: '#ffd17a', description: 'A close-range hilt strike that stuns for 2s.', damage: 65, cooldown: 5500, range: 155, windup: 155, recovery: 245 },
  { name: 'Cleave', accent: '#ff9370', description: 'A heavy, wide sweep with extra reach.', damage: 155, cooldown: 7500, range: 295, windup: 340, recovery: 460 },
] as const

export const skillIds = [0, 1, 2, 3] as const
export type SkillId = typeof skillIds[number]

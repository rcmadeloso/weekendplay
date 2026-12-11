export const sprites = {
  "idle": {
    "x": 0.31,
    "y": 1,
    "scale": 0.57645
  },
  "walk-a": {
    "x": 0.57,
    "y": 1,
    "scale": 1.009259
  },
  "walk-b": {
    "x": 0.57,
    "y": 1,
    "scale": 1.003067
  },
  "windup": {
    "x": 0.52,
    "y": 1,
    "scale": 1.046512
  },
  "strike": {
    "x": 0.31,
    "y": 1,
    "scale": 1.045307
  },
  "recover": {
    "x": 0.39,
    "y": 1,
    "scale": 1.040268
  },
  "pommel-windup": {
    "x": 0.65,
    "y": 1,
    "scale": 0.75644
  },
  "pommel-strike": {
    "x": 0.49,
    "y": 1,
    "scale": 0.801609
  },
  "cleave-windup": {
    "x": 0.72,
    "y": 1,
    "scale": 0.890591
  },
  "cleave-strike": {
    "x": 0.39,
    "y": 1,
    "scale": 0.808625
  }
} as const

export type Pose = keyof typeof sprites

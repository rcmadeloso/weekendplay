export const sprites = {
  "idle": {
    "x": 0.31,
    "y": 1,
    "scale": 0.57645
  },
  "stride-0": {
    "x": 0.67,
    "y": 1,
    "scale": 0.903315
  },
  "stride-1": {
    "x": 0.68,
    "y": 1,
    "scale": 0.916201
  },
  "stride-2": {
    "x": 0.65,
    "y": 1,
    "scale": 0.910615
  },
  "stride-3": {
    "x": 0.66,
    "y": 1,
    "scale": 0.913408
  },
  "stride-4": {
    "x": 0.67,
    "y": 1,
    "scale": 0.905817
  },
  "stride-5": {
    "x": 0.66,
    "y": 1,
    "scale": 0.910615
  },
  "stride-6": {
    "x": 0.66,
    "y": 1,
    "scale": 0.910364
  },
  "stride-7": {
    "x": 0.67,
    "y": 1,
    "scale": 0.913408
  },
  "quick-0": {
    "x": 0.76,
    "y": 1,
    "scale": 0.898876
  },
  "quick-1": {
    "x": 0.3,
    "y": 1,
    "scale": 0.860849
  },
  "quick-2": {
    "x": 0.42,
    "y": 1,
    "scale": 0.836066
  },
  "quick-3": {
    "x": 0.34,
    "y": 1,
    "scale": 0.913793
  },
  "guard-0": {
    "x": 0.42,
    "y": 1,
    "scale": 0.864865
  },
  "guard-1": {
    "x": 0.32,
    "y": 1,
    "scale": 1.016835
  },
  "guard-2": {
    "x": 0.31,
    "y": 1,
    "scale": 1.041667
  },
  "guard-3": {
    "x": 0.36,
    "y": 1,
    "scale": 0.871935
  },
  "pommel-0": {
    "x": 0.72,
    "y": 1,
    "scale": 0.916905
  },
  "pommel-1": {
    "x": 0.71,
    "y": 1,
    "scale": 1.023973
  },
  "pommel-2": {
    "x": 0.69,
    "y": 1,
    "scale": 0.889205
  },
  "pommel-3": {
    "x": 0.66,
    "y": 1,
    "scale": 0.793427
  },
  "cleave-0": {
    "x": 0.66,
    "y": 1,
    "scale": 0.917241
  },
  "cleave-1": {
    "x": 0.4,
    "y": 1,
    "scale": 0.993548
  },
  "cleave-2": {
    "x": 0.37,
    "y": 1,
    "scale": 0.961039
  },
  "cleave-3": {
    "x": 0.3,
    "y": 1,
    "scale": 0.98125
  }
} as const

export type Pose = keyof typeof sprites

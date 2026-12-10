const UserIntelligenceProfile = {
  declaredProfile: {
    area: null,
    interests: [],
    objective: null,
  },

  detectedIntent: null,

  confidence: 0,

  behaviorSignals: {
    views: 0,
    saves: 0,
    reactions: 0,
    follows: 0,
    comments: 0,
  },

  version: "1.0",

  createdAt: new Date().toISOString(),

  updatedAt: new Date().toISOString(),
}
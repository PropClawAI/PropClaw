// TODO (Phase 3): Implement comps-pull command
// Pull comparable sales from CoStar/Yardi for a given property

export const compsPullCommand = {
  name: 'propclaw-comps-pull',
  description: 'Pull comparable sales for a given location and asset class',
  acceptsArgs: true as const,
  handler: async (_ctx: { args?: string }) => ({
    text: '⚠️ **comps-pull** is not yet implemented. Coming in Phase 3.',
  }),
};

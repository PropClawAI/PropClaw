// TODO (Phase 2): Implement covenant-check command
// Check all covenants for a property/fund against current metrics

export const covenantCheckCommand = {
  name: 'propclaw-covenant-check',
  description: 'Check loan covenant compliance for portfolio properties',
  acceptsArgs: true as const,
  handler: async (_ctx: { args?: string }) => ({
    text: '⚠️ **covenant-check** is not yet implemented. Coming in Phase 2.',
  }),
};

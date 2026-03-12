// TODO (Phase 3): Implement deal scoring model
// Score deals 0-100 using rules + lightweight LLM assistance

export const dealScoreCommand = {
  name: 'propclaw-deal-score',
  description: 'Score a deal 0–100 using proprietary investment criteria',
  acceptsArgs: true as const,
  handler: async (_ctx: { args?: string }) => ({
    text: '⚠️ **deal-score** is not yet implemented. Coming in Phase 3.',
  }),
};

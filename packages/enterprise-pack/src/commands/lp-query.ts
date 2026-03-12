// TODO (Phase 2): Implement lp-query command
// Answer LP questions about their investments (with RBAC + PII filtering)

export const lpQueryCommand = {
  name: 'propclaw-lp-query',
  description: 'Answer LP questions about their fund investments',
  acceptsArgs: true as const,
  handler: async (_ctx: { args?: string }) => ({
    text: '⚠️ **lp-query** is not yet implemented. Coming in Phase 2.',
  }),
};

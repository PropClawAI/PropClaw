// TODO (Phase 3): Implement doc-search command
// Semantic search across indexed investment documents using OpenClaw memory tool

export const docSearchCommand = {
  name: 'propclaw-doc-search',
  description: 'Semantic search across investment documents (memos, leases, reports)',
  acceptsArgs: true as const,
  handler: async (_ctx: { args?: string }) => ({
    text: '⚠️ **doc-search** is not yet implemented. Coming in Phase 3.',
  }),
};

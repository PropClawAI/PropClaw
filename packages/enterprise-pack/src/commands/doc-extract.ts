// TODO (Phase 3): Implement doc-extract command
// Extract structured data from documents using LLM + provided JSON schema

export const docExtractCommand = {
  name: 'propclaw-doc-extract',
  description: 'Extract structured data from documents using a provided JSON schema',
  acceptsArgs: true as const,
  handler: async (_ctx: { args?: string }) => ({
    text: '⚠️ **doc-extract** is not yet implemented. Coming in Phase 3.',
  }),
};

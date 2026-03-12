// TODO (Phase 2): Implement lp-draft command
// Generate LP quarterly reports, capital call notices, and distribution notices
// REQUIRES HITL gate for send:true operations

export const lpDraftCommand = {
  name: 'propclaw-lp-draft',
  description: 'Draft LP communications (quarterly reports, capital calls, distributions)',
  acceptsArgs: true as const,
  handler: async (_ctx: { args?: string }) => ({
    text: '⚠️ **lp-draft** is not yet implemented. Coming in Phase 2.',
  }),
};

// TODO (Phase 3): Implement alert-subscribe command
// Subscribe to market condition alerts (e.g., "notify when cap rates in Austin multifamily exceed 5%")

export const alertSubscribeCommand = {
  name: 'propclaw-alert-subscribe',
  description: 'Subscribe to market condition alerts for automatic notifications',
  acceptsArgs: true as const,
  handler: async (_ctx: { args?: string }) => ({
    text: '⚠️ **alert-subscribe** is not yet implemented. Coming in Phase 3.',
  }),
};

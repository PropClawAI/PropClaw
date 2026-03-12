// TODO (Phase 3): Implement full deal-fetch command
// Fetch full deal details + comps, with cache fallback

export const dealFetchCommand = {
  name: 'propclaw-deal-fetch',
  description: 'Fetch full property details and comparable sales for a deal',
  acceptsArgs: true as const,
  handler: async (_ctx: { args?: string }) => ({
    text: '⚠️ **deal-fetch** is not yet implemented. Coming in Phase 3.',
  }),
};

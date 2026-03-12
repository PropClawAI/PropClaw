// TODO (Phase 2): Implement HITL gate middleware
// Intercepts high-risk operations and requires human approval before proceeding
//
// High-risk triggers:
//   - propclaw-lp-draft with send:true
//   - propclaw-underwrite when DSCR < threshold or LTV > threshold
//   - Future: capital call, distribution execution

export function getHitlGateHooks() {
  return {
    onToolCall: (_ctx: { toolName?: string; args?: unknown; userId?: string }) => {
      // TODO: Check rules config, intercept if high-risk, send Slack approval request
    },
  };
}

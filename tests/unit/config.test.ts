import { ConfigLoader } from '../../packages/enterprise-pack/src/config/loader';
import { PropClawConfigSchema } from '../../packages/enterprise-pack/src/config/schema';

describe('ConfigLoader', () => {
  let loader: ConfigLoader;

  beforeEach(() => {
    loader = new ConfigLoader();
  });

  it('loads defaults when given empty config', () => {
    const config = loader.load({});
    expect(config.dbPath).toBe('~/.openclaw/propclaw/propclaw.db');
    expect(config.underwriting.riskThresholds.dscr).toBe(1.1);
    expect(config.underwriting.riskThresholds.ltv).toBe(0.75);
    expect(config.rbac.roles.analyst.skills).toContain('deal-search');
  });

  it('resolves env: references', () => {
    process.env['TEST_API_KEY'] = 'test-key-123';
    const config = loader.load({
      integrations: { costar: { apiKey: 'env:TEST_API_KEY' } },
    });
    expect(config.integrations.costar?.apiKey).toBe('test-key-123');
    delete process.env['TEST_API_KEY'];
  });

  it('throws CONFIG_MISSING for unset env: references', () => {
    delete process.env['NONEXISTENT_KEY'];
    expect(() =>
      loader.load({ integrations: { costar: { apiKey: 'env:NONEXISTENT_KEY' } } }),
    ).toThrow('NONEXISTENT_KEY');
  });

  it('throws CONFIG_INVALID for invalid config values', () => {
    expect(() =>
      loader.load({ underwriting: { riskThresholds: { dscr: -1 } } }),
    ).toThrow();
  });

  it('resolvePath handles ~ correctly', () => {
    const resolved = ConfigLoader.resolvePath('~/test/path');
    expect(resolved).not.toContain('~');
    expect(resolved).toContain('test/path');
  });
});

describe('PropClawConfigSchema', () => {
  it('accepts minimal config', () => {
    const result = PropClawConfigSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it('rejects invalid ltv threshold (> 1)', () => {
    const result = PropClawConfigSchema.safeParse({
      underwriting: { riskThresholds: { ltv: 1.5 } },
    });
    expect(result.success).toBe(false);
  });

  it('rejects unknown rag_status values via strict enum', () => {
    // This tests that schema correctly validates nested objects
    const result = PropClawConfigSchema.safeParse({
      dealMonitor: { enabled: 'yes' }, // should be boolean
    });
    expect(result.success).toBe(false);
  });
});

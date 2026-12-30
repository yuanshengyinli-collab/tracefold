export const beforeVersion = '2.1.339';
export const afterVersion = '2.1.346';
export const firstTime = Date.UTC(2026, 11, 1, 9, 13, 27, 321);

export function usageRecord(id, time, write, overrides = {}) {
  return {
    type: 'assistant',
    timestamp: time == null ? null : new Date(time).toISOString(),
    version: beforeVersion,
    sessionId: 'sample-private-session',
    cwd: '/sample-private-project',
    message: {
      id: 'sample-private-message-' + id,
      model: 'test-opus',
      content: [{type: 'text', text: 'sample-private-text'}],
      usage: {
        input_tokens: 100,
        output_tokens: 25,
        cache_read_input_tokens: 900 - write,
        cache_creation_input_tokens: write,
        cache_creation: {ephemeral_5m_input_tokens: write, ephemeral_1h_input_tokens: 0},
      },
    },
    ...overrides,
  };
}

export function requestGapFixture() {
  const minute = 60_000;
  const old = [[0, 40], [299_999, 80], [2 * minute, 80], [5 * minute, 250], [60 * minute - 1, 250], [60 * minute, 900]];
  const latest = [[0, 40], [299_999, 80], [2 * minute, 80], [5 * minute, 250], [60 * minute, 900], [60 * minute + 1, 900]];
  return [[beforeVersion, old], [afterVersion, latest]].map(([version, samples], index) => {
    let time = firstTime + index * 86_400_000;
    return samples.map(([elapsed, write], i) => {
      time += elapsed;
      return usageRecord(index * samples.length + i, time, write, {version});
    });
  });
}

// Synthetic fixture goes through the exact same parser and analysis as a local import.
export function sampleLog() {
  const curves = [[2800,3600,6200,5600,6900,7300,9200,8700,10800,12900],
    [5100,7200,11100,9800,12500,13800,16400,15700,20400,25000]];
  const records = [];
  for (const v of [0, 1]) {
    let clock = Date.UTC(2026, 11, v ? 15 : 7, 9);
    for (let i = 0; i < 100; i++) {
      const group = Math.floor(i / 10), k = i % 10, sub = k >= 7;
      const write = curves[v][group] + (k * 2 - 9) * (v ? 130 : 80);
      const input = 210 + 4 * k;
      const read = 18000 + group * 11000 + k * 600 + v * 900 - write - input;
      const five = Math.round(write * (sub ? (v ? .90 : .50) : (v ? .21 : .11)));
      clock += (k === 8 && v ? 390 : 16 + 2 * k) * 1000;
      const message = {id: 'example-' + v + '-' + i, type: 'message', role:'assistant',
        model: k % 2 ? 'claude-opus-4-6' : 'claude-sonnet-4-6', content: [],
        usage: {input_tokens: input, output_tokens: (v ? 1418 : 1296) + 24 * (2 * k - 9),
          cache_read_input_tokens: read, cache_creation_input_tokens: write,
          cache_creation: {ephemeral_5m_input_tokens: five, ephemeral_1h_input_tokens: write - five}}};
      records.push(JSON.stringify({traceFoldSample: true, type: 'assistant', version: v ? '2.1.346' : '2.1.337',
        cwd: '/sample/workspace', sessionId: 'session-' + v, timestamp: new Date(clock).toISOString(),
        isSidechain: sub, agentId: sub ? 'agent-' + v : undefined, message}));
    }
  }
  return records.join('\n');
}

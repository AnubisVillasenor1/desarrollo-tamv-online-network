import { describe, expect, it } from 'vitest';
import { describeError } from '../../src/lib/lib/error-capture';

describe('error capture log descriptions', () => {
  it('never includes error messages or stack content', () => {
    const error = new Error('Bearer secret-token');
    error.stack = 'Error: Bearer secret-token\n at /private/path';

    expect(describeError(error)).toBe('Error details withheld');
    expect(describeError('Bearer secret-token')).toBe('Diagnostic details withheld');
  });
});

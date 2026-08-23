import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./src/test/setup.ts'],
    // integration tests (running/leetcode/dashboard) share the same seeded built-in categories
    // across files, so running test files in parallel races concurrent inserts/counts against
    // those shared rows. Serializing files is cheap here (the whole suite runs in well under a
    // second) and avoids that entirely, rather than making every test defensively scope its
    // assertions to exact entry ids.
    fileParallelism: false,
  },
});

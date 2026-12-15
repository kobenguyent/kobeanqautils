import type { Command } from 'commander';
import {
  generateObjectIds,
  parseObjectId,
  type ObjectIdFormat,
} from '../lib/tools.js';
import { printError, printTable } from '../utils/output.js';

export function registerObjectIdCommand(program: Command): void {
  program
    .command('objectid')
    .alias('oid')
    .description('Generate or inspect 12-byte MongoDB BSON ObjectIds')
    .option('-c, --count <number>', 'number of ObjectIds to generate (1–100)', '1')
    .option('-t, --timestamp <value>', 'custom Unix seconds or ISO-8601 date string')
    .option('-u, --uppercase', 'output uppercase 24-character hex')
    .option('--shell', 'wrap output as ObjectId("...")')
    .option('--inspect <id>', 'validate and decode an existing MongoDB ObjectId')
    .action((options: {
      count: string;
      timestamp?: string;
      uppercase?: boolean;
      shell?: boolean;
      inspect?: string;
    }) => {
      if (options.inspect) {
        const info = parseObjectId(options.inspect);
        if (!info.valid) {
          printError(info.error ?? 'Invalid MongoDB ObjectId');
          process.exit(1);
        }
        printTable([
          ['ObjectId', info.hex],
          ['Created (UTC)', info.isoDate ?? ''],
          ['Timestamp (s)', String(info.timestampSeconds ?? '')],
          ['Random (5B)', info.randomHex ?? ''],
          ['Counter (3B)', `${info.counterHex ?? ''} (${info.counter ?? 0})`],
        ]);
        return;
      }

      const count = parseInt(options.count, 10);
      if (isNaN(count) || count < 1) {
        printError('--count must be a positive integer');
        process.exit(1);
      }

      const format: ObjectIdFormat = options.shell
        ? 'shell'
        : options.uppercase
          ? 'uppercase'
          : 'hex';

      try {
        const ids = generateObjectIds(count, {
          timestamp: options.timestamp,
          format,
        });
        ids.forEach((id) => console.log(id));
      } catch (err) {
        printError(err instanceof Error ? err.message : 'Failed to generate ObjectId');
        process.exit(1);
      }
    });
}

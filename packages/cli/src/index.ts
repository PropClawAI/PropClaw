#!/usr/bin/env node
import { Command } from 'commander';
import { runInit } from './commands/init.js';
import { runDoctor } from './commands/doctor.js';
import { runMigrate } from './commands/migrate.js';
import { runIndexDocs } from './commands/index-docs.js';

const program = new Command();

program
  .name('propclaw')
  .description('PropClaw CLI — manage your PropClaw OpenClaw plugin')
  .version('1.0.0');

program
  .command('init')
  .description('Initialize PropClaw: create config directories, template config, and database')
  .action(() => { void runInit(); });

program
  .command('doctor')
  .description('Check PropClaw configuration and report any issues')
  .action(() => { void runDoctor(); });

program
  .command('migrate')
  .description('Run pending database migrations')
  .action(() => { void runMigrate(); });

program
  .command('index-docs')
  .description('Index documents into the PropClaw vector search index')
  .argument('[dir]', 'Directory containing documents to index')
  .action((dir?: string) => { void runIndexDocs(dir); });

program.parse();

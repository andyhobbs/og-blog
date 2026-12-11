#!/usr/bin/env node
// Керування користувачами з консолі. Працює з тією базою, на яку вказує DATABASE_URL.
//
//   node scripts/users.js add <логін> [--role admin|user]   створити (пароль запитається)
//   node scripts/users.js passwd <логін>                     змінити пароль (завершує його сесії)
//   node scripts/users.js role <логін> <admin|user>          змінити роль
//   node scripts/users.js remove <логін>                     видалити
//   node scripts/users.js list                               список
//
// Пароль вводиться приховано; без терміналу читається перший рядок stdin або змінна USER_PASSWORD.
// Vercel (Neon):  vercel env pull --environment=production .env.local && node --env-file=.env.local scripts/users.js add admin --role admin
// Docker:         docker compose exec app node scripts/users.js add admin --role admin
// Розробка:       docker compose -f compose.dev.yml exec dev npm run users -- list
import { parseArgs } from 'node:util';
import { closeDatabase } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { createUser, listUsers, removeUser, setPassword, setRole } from '../src/services/user.service.js';

const USAGE = `Використання:
  users add <логін> [--role admin|user]
  users passwd <логін>
  users role <логін> <admin|user>
  users remove <логін>
  users list`;

function describeDatabase() {
  const url = new URL(env.DATABASE_URL);
  return `PostgreSQL ${url.hostname}${url.pathname}`;
}

// Прихований ввід: символи не відображаються в терміналі
function promptHidden(question) {
  return new Promise((resolve, reject) => {
    const { stdin, stdout } = process;
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          cleanup();
          stdout.write('\n');
          return resolve(value);
        }
        if (ch === '\u0003') {
          cleanup();
          stdout.write('\n');
          return reject(new Error('Скасовано'));
        }
        if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
        else if (ch >= ' ') value += ch;
      }
    };
    const cleanup = () => {
      stdin.off('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
    };
    stdin.on('data', onData);
  });
}

async function readFirstLine() {
  let data = '';
  for await (const chunk of process.stdin) {
    data += chunk;
    if (data.includes('\n')) break;
  }
  return data.split(/\r?\n/)[0];
}

async function askPassword() {
  if (process.env.USER_PASSWORD) return process.env.USER_PASSWORD;
  if (!process.stdin.isTTY) return readFirstLine();
  const password = await promptHidden('Пароль: ');
  if ((await promptHidden('Ще раз: ')) !== password) throw new Error('Паролі не збігаються');
  return password;
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { role: { type: 'string', default: 'user' }, help: { type: 'boolean', short: 'h' } },
  });
  const [command, username, arg] = positionals;
  if (values.help || !command) return console.log(USAGE);

  console.log(`База: ${describeDatabase()}`);
  switch (command) {
    case 'add': {
      if (!username) throw new Error(USAGE);
      const user = await createUser({ username, role: values.role, password: await askPassword() });
      console.log(`Створено: ${user.username} (${user.role})`);
      break;
    }
    case 'passwd': {
      if (!username) throw new Error(USAGE);
      const user = await setPassword(username, await askPassword());
      console.log(`Пароль змінено: ${user.username}`);
      break;
    }
    case 'role': {
      if (!username || !arg) throw new Error(USAGE);
      const user = await setRole(username, arg);
      console.log(`Роль змінено: ${user.username} → ${user.role}`);
      break;
    }
    case 'remove': {
      if (!username) throw new Error(USAGE);
      await removeUser(username);
      console.log(`Видалено: ${username}`);
      break;
    }
    case 'list': {
      const users = await listUsers();
      if (!users.length) console.log('Користувачів немає');
      for (const u of users) console.log(`${String(u.id).padStart(4)}  ${u.username.padEnd(32)} ${u.role}`);
      break;
    }
    default:
      throw new Error(USAGE);
  }
}

try {
  await main();
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}

/**
 * Creates the store's owner. There can be one, and no web page or API can make one:
 *
 *   npm run owner:create
 *
 * It asks for a name, an email address and a password. The password is not shown, stored in the
 * shell history or written to a log. Point the environment at the live database to do it there.
 */
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { getServerEnv } from "@/config/env";
import { disconnectFromDatabase } from "@/server/db/connection";
import { AppError } from "@/server/errors/app-error";
import { createOwner, createOwnerSchema } from "@/server/modules/identity";

let hidden = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
const terminal = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
const lines = terminal[Symbol.asyncIterator]();

async function ask(question, { secret = false } = {}) {
  process.stdout.write(question);
  hidden = secret;
  const { value = "" } = await lines.next();
  hidden = false;
  if (secret) process.stdout.write("\n");
  return value;
}

const fail = (message) => {
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
};

const database = new URL(getServerEnv().DATABASE_URL);

try {
  process.stdout.write(`Database: ${database.pathname.slice(1)} on ${database.host}\n`);
  const answers = {
    firstName: await ask("First name: "),
    lastName: await ask("Last name: "),
    email: await ask("Email: "),
    password: await ask("Password (at least 10 characters, not shown): ", { secret: true }),
  };
  const repeated = await ask("Password again: ", { secret: true });
  const input = createOwnerSchema.safeParse(answers);
  if (!input.success) fail(input.error.issues.map(({ message }) => message).join("\n"));
  else if (repeated !== answers.password) fail("The two passwords are different. Nothing was created.");
  else {
    const { email } = await createOwner(input.data);
    process.stdout.write(`${email} is now the owner. Sign in at /admin/login.\n`);
  }
} catch (error) {
  if (!(error instanceof AppError)) throw error;
  fail(error.message);
} finally {
  terminal.close();
  await disconnectFromDatabase();
}

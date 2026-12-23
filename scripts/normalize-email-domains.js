// One-off: move staff logins on leftover test domains to @drclinic.pk.
// Dry run by default; pass --apply to write.
//
//   node --env-file=.env scripts/normalize-email-domains.js           # preview
//   node --env-file=.env scripts/normalize-email-domains.js --apply   # do it
//
// Keeps the part before the "@" and the password. A login whose new address
// already exists is reported and left untouched. Every change is audit-logged.
// Whoever uses a changed login must be told their new sign-in email.

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const APPLY = process.argv.includes("--apply");
const OLD_DOMAINS = ["clinic.com", "medscript.test"];
const NEW_DOMAIN = "drclinic.pk";

async function main() {
  console.log(`Database: ${new URL(process.env.DATABASE_URL).host}`);
  console.log(APPLY ? "Mode: APPLY (writing changes)\n" : "Mode: dry run (no changes; pass --apply to write)\n");

  const actor = await prisma.user.findFirst({ where: { role: "admin", isActive: true }, orderBy: { createdAt: "asc" } });
  if (!actor) throw new Error("No active admin to attribute the audit log to; aborting.");

  const users = await prisma.user.findMany({ select: { id: true, email: true, role: true, isActive: true } });
  const taken = new Set(users.map((u) => u.email.toLowerCase()));
  const changes = [];
  const skipped = [];

  for (const u of users) {
    const [local, domain] = u.email.toLowerCase().split("@");
    if (!OLD_DOMAINS.includes(domain)) continue;
    const to = `${local}@${NEW_DOMAIN}`;
    const row = { id: u.id, role: u.role, active: u.isActive, from: u.email, to };
    if (taken.has(to)) {
      skipped.push(row);
    } else {
      taken.add(to);
      changes.push(row);
    }
  }

  const show = (rows) => console.table(rows.map(({ role, active, from, to }) => ({ role, active, from, to })));
  console.log(`Changes (${changes.length}):`);
  if (changes.length) show(changes);
  console.log(`Skipped, new address already in use (${skipped.length}):`);
  if (skipped.length) show(skipped);

  if (!APPLY) return;

  for (const c of changes) {
    await prisma.$transaction([
      prisma.user.update({ where: { id: c.id }, data: { email: c.to } }),
      prisma.auditLog.create({
        data: { userId: actor.id, action: "normalized_email", entityType: "user", entityId: c.id, details: { from: c.from, to: c.to } },
      }),
    ]);
  }
  console.log(`\nDone: ${changes.length} change(s) applied.`);
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

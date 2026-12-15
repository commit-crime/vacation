import 'dotenv/config'

import { randomInt } from 'node:crypto'
import { Client } from 'pg'
import { hashPassword } from '@/lib/server/services/password-core'
import { emailSchema } from '@/lib/shared/schemas/auth'

const usage = `Usage:
  bun run admin:create <admin-email> [display-name] [--reset-password]

Examples:
  bun run admin:create stephenprahl@gmail.com "Store Owner"
  bun run admin:create owner@example.com --reset-password

The email must already be present in ADMIN_EMAILS. New accounts receive a generated password. Existing accounts are marked verified/admin; use --reset-password only when you want a new generated password.`

function parseArgs(argv: string[]) {
  if (argv.includes('--help') || argv.includes('-h')) return { help: true as const }
  const resetPassword = argv.includes('--reset-password')
  const positional = argv.filter((value) => value !== '--reset-password')
  const email = positional[0]
  if (!email) return { help: true as const }
  return { help: false as const, email, name: positional[1] ?? 'Store Owner', resetPassword }
}

function randomCharacter(alphabet: string) {
  return alphabet[randomInt(alphabet.length)]
}

function generatePassword() {
  const lower = 'abcdefghjkmnpqrstuvwxyz'
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const digits = '23456789'
  const alphabet = `${lower}${upper}${digits}`
  const characters = [randomCharacter(lower), randomCharacter(upper), randomCharacter(digits)]

  while (characters.length < 24) characters.push(randomCharacter(alphabet))
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(index + 1)
    const current = characters[index]
    characters[index] = characters[swapIndex] as string
    characters[swapIndex] = current as string
  }
  return characters.join('')
}

function getAdminEmails() {
  return (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean)
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.help) {
    console.log(usage)
    return
  }

  const email = emailSchema.parse(args.email).toLowerCase()
  const name = args.name.trim()
  if (name.length < 2 || name.length > 120) throw new Error('Display name must be between 2 and 120 characters.')

  if (!getAdminEmails().includes(email)) {
    console.error(`Cannot bootstrap ${email}: it is not present in ADMIN_EMAILS.`)
    console.error(`Add this to .env, restart the dev server afterward, then run this command again:\n\nADMIN_EMAILS=${email}`)
    process.exitCode = 1
    return
  }

  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) throw new Error('DATABASE_URL is not configured')

  const client = new Client({
    connectionString: databaseUrl,
    ...(process.env.NODE_ENV === 'production' ? { ssl: { rejectUnauthorized: true } } : {})
  })

  await client.connect()
  try {
    await client.query('begin')
    const existingRows = await client.query<{ id: string }>('select id from users where lower(email) = lower($1) limit 1', [email])
    const existing = existingRows.rows[0]
    let generatedPassword: string | null = null
    let created = false
    let userId: string

    if (existing) {
      userId = existing.id
      let passwordHash: string | null = null
      if (args.resetPassword) {
        generatedPassword = generatePassword()
        passwordHash = await hashPassword(generatedPassword)
      }
      if (passwordHash) {
        await client.query(
          `update users
             set role = 'admin',
                 email_verified_at = coalesce(email_verified_at, now()),
                 password_hash = $2,
                 updated_at = now()
           where id = $1`,
          [userId, passwordHash]
        )
        await client.query('delete from auth_sessions where user_id = $1', [userId])
      } else {
        await client.query(
          `update users
             set role = 'admin',
                 email_verified_at = coalesce(email_verified_at, now()),
                 updated_at = now()
           where id = $1`,
          [userId]
        )
      }
    } else {
      generatedPassword = generatePassword()
      const passwordHash = await hashPassword(generatedPassword)
      const inserted = await client.query<{ id: string }>(
        `insert into users (name, email, password_hash, role, email_verified_at, created_at, updated_at)
         values ($1, $2, $3, 'admin', now(), now(), now())
         returning id`,
        [name, email, passwordHash]
      )
      userId = inserted.rows[0]?.id ?? ''
      created = true
    }

    if (!userId) throw new Error('Admin user could not be created or updated')
    await client.query('commit')

    console.log(created ? 'Admin account created.' : 'Existing account confirmed as a verified admin.')
    console.log(`Email: ${email}`)
    if (generatedPassword) {
      console.log(`Generated password: ${generatedPassword}`)
      console.log('Store this password now; it will not be shown again.')
    } else {
      console.log('Use the existing account password, or rerun with --reset-password to generate a new one.')
    }
    console.log('Sign in at /login, then open /admin.')
  } catch (error) {
    await client.query('rollback').catch(() => undefined)
    throw error
  } finally {
    await client.end().catch(() => undefined)
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})

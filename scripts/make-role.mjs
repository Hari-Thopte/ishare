#!/usr/bin/env node
/**
 * Bootstrap script: promote a user to 'verified_reviewer' or 'teacher'.
 *
 * Usage:
 *   MONGODB_URI=mongodb://... node scripts/make-role.mjs user@example.com verified_reviewer
 *   MONGODB_URI=mongodb://... node scripts/make-role.mjs user@example.com teacher
 */
import mongoose from 'mongoose'
import process from 'node:process'

const VALID_ROLES = ['verified_reviewer', 'teacher', 'admin', 'learner']

async function main() {
  const [email, role] = process.argv.slice(2)
  if (!email || !role) {
    console.error('Usage: node scripts/make-role.mjs <email> <role>')
    console.error(`Valid roles: ${VALID_ROLES.join(', ')}`)
    process.exit(1)
  }
  if (!VALID_ROLES.includes(role)) {
    console.error(`Invalid role "${role}". Valid roles: ${VALID_ROLES.join(', ')}`)
    process.exit(1)
  }
  const uri = process.env.MONGODB_URI
  if (!uri) {
    console.error('MONGODB_URI environment variable is required.')
    process.exit(1)
  }

  await mongoose.connect(uri)

  const User =
    mongoose.models.User ||
    mongoose.model(
      'User',
      new mongoose.Schema(
        {
          email: String,
          role: String,
          isVerifiedReviewer: Boolean,
        },
        { strict: false },
      ),
    )

  const update = {
    role,
    ...(role === 'verified_reviewer' ? { isVerifiedReviewer: true } : {}),
  }

  const result = await User.findOneAndUpdate({ email: email.toLowerCase().trim() }, { $set: update }, { new: true })

  if (!result) {
    console.error(`No user found with email: ${email}`)
    process.exit(1)
  }

  console.log(`✓ ${result.email} is now role="${result.role}"`)
  await mongoose.disconnect()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

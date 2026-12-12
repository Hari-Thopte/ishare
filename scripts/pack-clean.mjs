import { execSync } from 'node:child_process'
import { existsSync, rmSync, statSync } from 'node:fs'
import path from 'node:path'

const outputFile = 'ishare-submission-clean.zip'
if (existsSync(outputFile)) {
  rmSync(outputFile)
}

console.log('Creating clean zip archive without build/test artifacts...')
try {
  // Using built-in tar (available in modern Windows 10/11, macOS, and Linux)
  execSync(
    `tar --exclude="node_modules" --exclude="dist" --exclude="coverage" --exclude="test-results" --exclude="*.zip" --exclude=".git" -a -c -f ${outputFile} *`,
    { stdio: 'inherit' },
  )
  if (existsSync(outputFile)) {
    const sizeMb = (statSync(outputFile).size / (1024 * 1024)).toFixed(2)
    console.log(`Successfully created ${outputFile} (${sizeMb} MB).`)
  }
} catch (error) {
  console.error('Failed to create archive:', error.message)
  process.exit(1)
}


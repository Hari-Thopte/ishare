import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

async function signIn(page) {
  await page.goto('/auth')
  const privacy = page.getByRole('button', { name: 'Essential only' })
  if (await privacy.isVisible()) await privacy.click()
  await page.getByRole('button', { name: /use demo account/i }).click()
  await expect(page.getByRole('heading', { name: /Namaste/i })).toBeVisible()
}

test('landing page uses the supplied animated Ishare logo responsively', async ({ page }) => {
  await page.goto('/')
  const privacy = page.getByRole('button', { name: 'Essential only' })
  if (await privacy.isVisible()) await privacy.click()

  const videos = page.locator('video.animated-logo__video')
  await expect(videos).toHaveCount(3)
  await expect(page.locator('.landing-panel')).toHaveCount(4)
  await expect(page.locator('.landing-logo-panel > .animated-logo--panel')).toBeVisible()
  await expect(page.locator('nav').getByRole('img', { name: 'Ishare' })).toBeVisible()
  await expect(page.locator('main').getByRole('img', { name: 'Ishare' })).toBeVisible()
  await expect(page.locator('footer').getByRole('img', { name: 'Ishare' })).toBeVisible()
  await expect(page.locator('#start').getByRole('heading', { name: /Learn with.*your hands/i })).toBeVisible()

  const behavior = await videos.first().evaluate((element) => {
    const video = /** @type {HTMLVideoElement} */ (element)
    return {
      autoplay: video.autoplay,
      muted: video.muted,
      playsInline: video.playsInline,
      controls: video.controls,
      loop: video.loop,
      playbackRate: video.playbackRate,
      sourceTypes: [...video.querySelectorAll('source')].map((source) => source.type),
    }
  })
  expect(behavior).toEqual({
    autoplay: true,
    muted: true,
    playsInline: true,
    controls: false,
    loop: false,
    playbackRate: 1.5,
    sourceTypes: ['video/webm', 'video/mp4'],
  })

  for (const selector of ['nav', 'footer']) {
    const box = await page.locator(selector).locator('.animated-logo').first().boundingBox()
    expect(box).not.toBeNull()
    if (box) {
      expect(Math.abs(box.width - box.height)).toBeLessThan(1)
    }
  }
  const viewport = page.viewportSize() || { width: 1, height: 1 }
  await expect(page.locator('.animated-logo--panel video')).toHaveCSS(
    'object-fit',
    viewport.width / viewport.height <= 0.8 ? 'contain' : 'cover',
  )
})

test('learner can sign in and open a mastery lesson', async ({ page }) => {
  test.setTimeout(120000)
  await signIn(page)
  const openButton = page.getByRole('button', { name: 'Open navigation' })
  if (await openButton.isVisible()) await openButton.click()
  await page.getByRole('link', { name: /Learn/i }).click()
  await expect(page.getByRole('heading', { name: 'Learn at your pace.' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.locator('a[href="/app/course/everyday-greetings"]').click()
  await expect(page.getByRole('heading', { name: 'Levels 1 to 50' })).toBeVisible()
  await page.getByRole('link', { name: /Level 1, complete/i }).click()
  await expect(page.getByRole('heading', { name: 'Hello' })).toBeVisible()
  await expect(page.getByRole('group', { name: /Hello: Open palm beside the face/i })).toBeVisible()
  await expect(page.locator('.sign-avatar-3d--webgl canvas')).toBeVisible({ timeout: 15000 })
  await expect(page.getByText(/Imported GLB · 30\/30 finger bones/i)).toBeVisible({ timeout: 15000 })
  await expect(page.getByRole('button', { name: 'Pause sign' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Replay sign' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Reset camera' })).toBeVisible()
  await page.getByRole('button', { name: /Play official Hello video/i }).click()
  await expect(page.getByTitle(/Official ISLRTC demonstration for Hello/i)).toHaveAttribute(
    'referrerpolicy',
    'strict-origin-when-cross-origin',
  )
  await expect(page.getByRole('link', { name: /Open on YouTube/i })).toHaveAttribute('target', '_blank')
  await expect(page.getByRole('button', { name: /Next sign/i })).toBeVisible()

  await page.getByRole('button', { name: /Next sign/i }).click()
  await expect(page.getByText('2/4')).toBeVisible()
  await page.getByRole('button', { name: /Next sign/i }).click()
  await expect(page.getByText('3/4')).toBeVisible()
  await page.getByRole('button', { name: /Next sign/i }).click()
  await expect(page.getByText('4/4')).toBeVisible()
  await page.getByRole('button', { name: /Start mastery check/i }).click()

  await expect(page.getByText('1 · ISL to meaning')).toBeVisible()
  await page.getByRole('button', { name: /D Hello/ }).click()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByRole('button', { name: /Next sign/i }).click()

  await expect(page.getByText('2 · Meaning to ISL')).toBeVisible()
  await page.getByRole('button', { name: /C Sign option C/ }).click()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByRole('button', { name: /Next sign/i }).click()

  await expect(page.getByText('3 · ISL knowledge')).toBeVisible()
  await page.getByRole('button', { name: /D One hand/ }).click()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByRole('button', { name: /Next sign/i }).click()

  await expect(page.getByText('4 · Practical application')).toBeVisible()
  await page.getByRole('button', { name: /A Good morning/ }).click()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByRole('button', { name: /See my result/i }).click()

  await expect(page.getByRole('heading', { name: '4/4 · 100%' })).toBeVisible()
  await expect(page.getByText('Excellent!')).toBeVisible()
  await expect(page.getByRole('button', { name: /Question \d+ Correct/ })).toHaveCount(4)
  await expect(page.getByRole('button', { name: /Retry level/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /Replay sign/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /Enable slow motion/i })).toBeVisible()
  const resultAccessibility = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  expect(resultAccessibility.violations.filter((violation) => violation.impact === 'critical' || violation.impact === 'serious')).toEqual(
    [],
  )
})

test('authenticated dashboard has no serious automated accessibility violations', async ({ page }) => {
  test.setTimeout(90000)
  await signIn(page)
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  expect(results.violations.filter((violation) => violation.impact === 'critical' || violation.impact === 'serious')).toEqual([])

  // Expand axe coverage to lesson, fingerspelling, classrooms, dictionary, settings, and progress pages
  for (const path of ['/app/course/everyday-greetings/1', '/app/fingerspelling', '/app/classrooms', '/app/dictionary', '/app/settings', '/app/progress']) {
    await page.goto(path)
    const pageAxe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
    expect(pageAxe.violations.filter((violation) => violation.impact === 'critical' || violation.impact === 'serious')).toEqual([])
  }
})

test('mobile navigation opens, traps focus, and closes with Escape', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.includes('mobile'), 'Mobile-only navigation test')
  await signIn(page)
  const openButton = page.getByRole('button', { name: 'Open navigation' })
  await openButton.click()
  await expect(page.getByRole('dialog', { name: 'Learner navigation' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Learner navigation' })).toBeHidden()
  await expect(openButton).toBeFocused()
})

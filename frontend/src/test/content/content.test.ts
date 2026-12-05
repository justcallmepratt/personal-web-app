import { describe, it, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { profile, projects, experience, certifications, education, leadership } from '@/content'

// Guards on the published content: the site is public, so the placeholder
// persona, made-up links and private contact details must not come back.

const everything = JSON.stringify({ profile, projects, experience, certifications, education, leadership })

describe('site content', () => {
  it('is the real profile, not the placeholder persona', () => {
    expect(profile.name).toBe('Pratham Sachan')
    expect(profile.location).toBe('Tampa, FL')
    expect(everything).not.toMatch(/night.?city|arasaka|militech|kang tao|netwatch|trauma team|braindance|quickhack/i)
  })

  it('has no placeholder or fake links', () => {
    expect(everything).not.toMatch(/example\.com|yourhandle|github\.com\/you\//i)
  })

  it('publishes no phone number or email address', () => {
    expect(profile.email).toBe('')
    expect(everything).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i)
    // US-style phone numbers; ISO dates such as 2024-07-01 must not trip it.
    expect(everything).not.toMatch(/\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/)
  })

  it('shows LinkedIn as the only social link', () => {
    expect(profile.socials).toEqual({ linkedin: 'https://linkedin.com/in/prathamsachan' })
  })

  // Off-site demos, each deployed from its own repo: Athlink (Athllinkmvp-DEMO), Ledger (ledger-demo)
  // and Vibe Engine (vibe-engine-xp-demo).
  const OFF_SITE_DEMOS = [
    'https://athllinkmvp-demo.vercel.app/',
    'https://ledger-core-demo.vercel.app',
    'https://vibe-engine-xp-demo.vercel.app',
  ]

  it('links projects only to the owner\'s GitHub, to pages of this site or to a listed off-site demo', () => {
    for (const p of projects) {
      if (p.repoUrl) expect(p.repoUrl).toMatch(/^https:\/\/github\.com\/justcallmepratt\//)
      if (p.demoUrl && !OFF_SITE_DEMOS.includes(p.demoUrl)) expect(p.demoUrl).toMatch(/^\/(?!\/)/)
    }
  })

  it('rates no skill with a percentage', () => {
    expect(profile.skills.length).toBeGreaterThan(0)
    expect(profile.skills.every((s) => s.level === undefined)).toBe(true)
  })

  it('keeps no hand-made CV: the PDF is generated at /resume.pdf', () => {
    expect(profile.cvUrl).toBe('')
    expect(existsSync(join(process.cwd(), 'public', 'cv.pdf'))).toBe(false)
    expect(existsSync(join(process.cwd(), 'public', 'resume.pdf'))).toBe(false)
  })

  it('lists the degree as the owner worded it, with its minor and no school, graduation date, honours, link or image', () => {
    expect(education).toEqual([
      {
        id: 1,
        degree: "Bachelor's in Computer Science",
        minor: 'Business Management',
        institution: 'University of Massachusetts Amherst',
        sortOrder: 1,
      },
    ])
  })

  it('lists no separate leadership role: mentoring is a bullet of the Raymond James role', () => {
    expect(leadership).toEqual([])
    expect(experience[0].highlights).toContain('Mentor new post-college associates joining the team')
  })

  it('marks exactly one role as current and leaves the unconfirmed internship end date empty', () => {
    expect(experience.filter((e) => e.current)).toHaveLength(1)
    const intern = experience.find((e) => e.role === 'Software Engineering Intern')
    expect(intern).toMatchObject({ current: false, endDate: null })
  })

  it('lists certifications with a name and issuer and no invented details', () => {
    expect(certifications.map((c) => c.name)).toEqual([
      'Microsoft Technology Associate',
      'Java Programming Masterclass',
      'TensorFlow',
    ])
    for (const c of certifications) {
      expect(c.issuer).toBeTruthy()
      expect(c.date).toBeUndefined()
      expect(c.credentialId).toBeUndefined()
      expect(c.url).toBeUndefined()
    }
  })

  it('points every on-site project image at a file in public/', () => {
    const local = projects.filter((p) => p.imageUrl.startsWith('/'))
    expect(local.length).toBeGreaterThan(0)
    for (const p of local) {
      expect(existsSync(join(process.cwd(), 'public', p.imageUrl)), p.imageUrl).toBe(true)
    }
  })
})

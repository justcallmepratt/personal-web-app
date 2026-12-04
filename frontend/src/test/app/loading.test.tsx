import { render } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import CertificationsLoading from '@/app/certifications/loading'
import ContactLoading from '@/app/contact/loading'
import ExperienceLoading from '@/app/experience/loading'
import ProjectsLoading from '@/app/projects/loading'
import ResearchLoading from '@/app/research/loading'
import ResumeLoading from '@/app/resume/loading'
import SkillsLoading from '@/app/skills/loading'

// A skeleton shorter than the viewport lets the footer show, then jump away
// when the content streams in. Filling the viewport keeps the footer off-screen.
describe('loading skeletons', () => {
  it.each([
    ['certifications', CertificationsLoading],
    ['contact', ContactLoading],
    ['experience', ExperienceLoading],
    ['projects', ProjectsLoading],
    ['research', ResearchLoading],
    ['resume', ResumeLoading],
    ['skills', SkillsLoading],
  ])('%s fills the viewport so the footer does not jump', (_name, Loading) => {
    const { container } = render(<Loading />)
    expect(container.firstElementChild).toHaveClass('min-h-screen')
  })
})

describe('projects skeleton', () => {
  it('is a list column plus one detail panel from lg up, like the journal', () => {
    const { container } = render(<ProjectsLoading />)
    expect(container.querySelector('.lg\\:grid-cols-\\[minmax\\(0\\,20rem\\)_minmax\\(0\\,1fr\\)\\]')).not.toBeNull()
    expect(container.querySelectorAll('.lg\\:hidden')).toHaveLength(5)
  })
})

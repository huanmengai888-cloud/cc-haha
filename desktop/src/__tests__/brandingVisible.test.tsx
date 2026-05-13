import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'

import { useSettingsStore } from '../stores/settingsStore'
import { useUIStore } from '../stores/uiStore'
import { TitleBar } from '../components/layout/TitleBar'
import NewTaskModal from '../pages/NewTaskModal'
import { ScheduledTasksEmpty } from '../pages/ScheduledTasksEmpty'
import { ScheduledTasksList } from '../pages/ScheduledTasksList'
import SessionControls from '../pages/SessionControls'

describe('HJCode branding surfaces', () => {
  beforeEach(() => {
    useSettingsStore.setState({ locale: 'en' })
    useUIStore.setState({ activeView: 'code' })
  })

  afterEach(() => {
    cleanup()
    useSettingsStore.setState({ locale: 'zh' })
  })

  it('renders HJCode in the title bar', () => {
    render(<TitleBar />)
    expect(screen.getByText('HJCode')).toBeInTheDocument()
  })

  it('renders HJCode in the new task modal page', () => {
    render(<NewTaskModal />)
    expect(screen.getByText('HJCode')).toBeInTheDocument()
  })

  it('renders HJCode in the scheduled tasks empty page', () => {
    render(<ScheduledTasksEmpty />)
    expect(screen.getByText('HJCode')).toBeInTheDocument()
  })

  it('renders HJCode in the scheduled tasks list page', () => {
    render(<ScheduledTasksList />)
    expect(screen.getByText('HJCode')).toBeInTheDocument()
  })

  it('renders HJCode in the session controls page', () => {
    render(<SessionControls />)
    expect(screen.getByText('HJCode')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Reply to HJCode...')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Reply to Claude...')).not.toBeInTheDocument()
  })

  it('uses theme glass tokens for session controls floating panels', () => {
    const { container } = render(<SessionControls />)

    const floatingPanels = Array.from(container.querySelectorAll<HTMLElement>('[style*="--color-surface-glass"]'))
    expect(floatingPanels).toHaveLength(3)
    for (const panel of floatingPanels) {
      expect(panel).toHaveStyle({ background: 'var(--color-surface-glass)' })
    }
  })
})

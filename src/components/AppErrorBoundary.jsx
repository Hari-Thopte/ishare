import { Component } from 'react'
import { reportError } from '../lib/telemetry.js'
import { AnimatedLogo } from './Logo.jsx'

export class AppErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error, info) {
    reportError(error, { componentStack: info.componentStack })
  }

  render() {
    if (this.state.failed)
      return (
        <main className="grid min-h-screen place-items-center bg-[var(--paper)] px-6">
          <div className="max-w-md rounded-[2rem] bg-white p-8 text-center">
            <AnimatedLogo variant="auth" className="mx-auto mb-7" />
            <h1 className="font-display text-3xl font-bold">Ishare hit an unexpected error.</h1>
            <p className="mt-3 text-sm text-[var(--muted)]">Reload the app to continue. Your saved progress is safe.</p>
            <button onClick={() => window.location.reload()} className="button button-dark mt-6">
              Reload Ishare
            </button>
          </div>
        </main>
      )
    return this.props.children
  }
}

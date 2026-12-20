import { Component, type ReactNode } from 'react';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Keep technical error details out of the user interface.
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fatal-overlay" role="alert">
          <div className="fatal-content">
            <p className="eyebrow">A Quiet Pause in the Kingdom</p>
            <h1>Something unexpected happened.</h1>
            <p className="lead">
              The winter scene could not finish opening right now. Your saved wishes and exchanges remain safe.
            </p>
            <button
              type="button"
              className="btn-gold"
              onClick={() => window.location.reload()}
            >
              Return to the Kingdom
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

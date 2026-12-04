import { Component, type ReactNode } from 'react';

import { CrashScreen } from './CrashScreen';

interface Props {
  children: ReactNode;
  /** Changing this clears the error (e.g. the current path). */
  resetKey?: string;
}

interface State {
  error: unknown;
  resetKey?: string;
}

/** Catches render errors so one broken screen doesn't blank the whole app. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey !== state.resetKey ? { error: null, resetKey: props.resetKey } : null;
  }

  componentDidCatch(error: unknown) {
    console.error('Screen crashed', error);
  }

  render() {
    if (this.state.error)
      return (
        <CrashScreen error={this.state.error} onRetry={() => this.setState({ error: null })} />
      );
    return this.props.children;
  }
}

import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Ikka Fashion ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FCFBF9] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E8DCE0] rounded-2xl p-8 text-center">
            <h1 className="font-display text-2xl text-[#1C191A] mb-3">
              Something went sideways
            </h1>
            <p className="text-sm text-[#5C5356] mb-6 leading-relaxed">
              We hit an unexpected issue displaying this section. Reload to continue browsing Ikka Fashion.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-[#9D2948] text-white text-sm font-medium rounded-lg hover:bg-[#7D1E38] transition-colors"
            >
              Reload Storefront
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

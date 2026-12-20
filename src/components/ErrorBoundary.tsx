import React from 'react';
import { PeepalLeafIcon } from './PeepalLogo';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let message = 'Something went wrong while loading Peepal Service Desk.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed?.error) {
        if (String(parsed.error).toLowerCase().includes('quota exceeded')) {
          message =
            'Daily database quota has been reached. Quota resets tomorrow at midnight Pacific time.';
        } else if (String(parsed.error).toLowerCase().includes('permission')) {
          message =
            'You do not have permission to view or change this record. Check with an Owner/Admin.';
        } else {
          message = String(parsed.error);
        }
      }
    } catch {
      if (error?.message) {
        message = error.message;
      }
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error) {
    console.error('Application Error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#000B3F] text-[#F4EEDF] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-[16px] bg-[#001670] border border-[rgba(242,195,110,0.25)] p-8 text-center">
            <div className="flex justify-center mb-4">
              <PeepalLeafIcon className="w-12 h-12" />
            </div>
            <h1 className="font-display text-3xl font-bold text-[#F4EEDF] mb-3">
              Unable to continue
            </h1>
            <p className="text-sm text-[#B9C1DC] mb-6 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-6 py-2.5 rounded-[12px] bg-[#F2C36E] text-[#000B3F] font-semibold text-sm hover:bg-[#f6cf88] transition-colors cursor-pointer"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

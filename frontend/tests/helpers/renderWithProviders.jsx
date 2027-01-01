import { render } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../../src/context/AuthContext.jsx';

/**
 * Renders a component wrapped in the application's providers for testing.
 * @param {React.ReactElement} ui - Component to render
 * @param {object} [options] - Render options
 * @returns {import('@testing-library/react').RenderResult}
 */
export function renderWithProviders(ui, options = {}) {
  return render(ui, {
    wrapper: ({ children }) => (
      <BrowserRouter>
        <AuthProvider>{children}</AuthProvider>
      </BrowserRouter>
    ),
    ...options,
  });
}

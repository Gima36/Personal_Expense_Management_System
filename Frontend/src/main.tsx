import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/global.css';
import './styles/shared.css';
import './styles/forms.css';
import './styles/transactions.css';
import './styles/budgets.css';
import './styles/goals.css';
import './styles/recurring.css';
import './styles/reports.css';
import './styles/notifications.css';
import './styles/admin.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

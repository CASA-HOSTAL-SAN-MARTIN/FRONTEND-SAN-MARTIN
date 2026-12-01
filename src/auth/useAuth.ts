import { useContext } from 'react';
import { AuthContext } from './context';
import type { AuthContextValue } from './authTypes';

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe ser utilizado dentro de un AuthProvider');
  }
  return context;
}

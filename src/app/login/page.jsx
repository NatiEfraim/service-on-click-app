import { Suspense } from 'react';
import { LoginForm } from '@/features/auth/LoginForm';

export const metadata = { title: 'התחברות' };

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

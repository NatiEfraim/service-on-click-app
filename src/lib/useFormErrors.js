import { useState } from 'react';

export function useFormErrors() {
  const [errors, setErrors] = useState({});
  const clearErrors = (...names) => setErrors((current) => (names.some((name) => current[name]) ? { ...current, ...Object.fromEntries(names.map((name) => [name, undefined])) } : current));
  return { errors, setErrors, clearErrors };
}

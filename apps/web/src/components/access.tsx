'use client';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Form, Field, value } from './forms';
import { send } from '../lib/api';
export function Login({ register = false }: { register?: boolean }) {
  const router = useRouter();
  return (
    <section className="auth panel stack">
      <div className="row">
        <Link className={!register ? 'gold' : ''} href="/login">
          Sign in
        </Link>{' '}
        /{' '}
        <Link className={register ? 'gold' : ''} href="/register">
          Create account
        </Link>
      </div>
      <h1>{register ? 'Create an account' : 'Welcome back'}</h1>
      <Form
        label={register ? 'Create account' : 'Sign in'}
        run={async (f) => {
          const login = { email: value(f, 'email'), password: value(f, 'password') };
          if (register)
            await send('auth/register', {
              ...login,
              firstName: value(f, 'firstName'),
              consent: f.has('consent'),
            });
          else await send('auth/login', login);
          router.replace('/account');
        }}
      >
        {register && (
          <Field label="First name" name="firstName" autoComplete="given-name" maxLength={100} />
        )}
        <Field label="Email" type="email" autoComplete="email" name="email" maxLength={320} />
        <Field
          label="Password"
          type="password"
          minLength={12}
          maxLength={128}
          name="password"
          autoComplete={register ? 'new-password' : 'current-password'}
        />
        {register ? (
          <>
            <p>Use 12–128 characters and test details only.</p>
            <label className="row">
              <input required name="consent" type="checkbox" />I agree to store these test details
              locally.
            </label>
          </>
        ) : (
          <p>Password reset email is unavailable in this local store.</p>
        )}
      </Form>
    </section>
  );
}
export function Logout() {
  const router = useRouter();
  return (
    <Form
      secondary
      label="Sign out"
      run={async () => {
        await send('auth/logout');
        router.replace('/');
      }}
    />
  );
}

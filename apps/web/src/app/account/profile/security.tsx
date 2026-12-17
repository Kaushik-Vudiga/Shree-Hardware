'use client';
import { Field, Form, value } from '../../../components/forms';
import { send } from '../../../lib/api';
export function Security({ others }: { others: number }) {
  return (
    <>
      {others > 0 && (
        <details>
          <summary>Other sessions</summary>
          <Form
            label="Sign out other sessions"
            confirm="Keep only this session signed in?"
            run={(f) =>
              send('auth/sessions/revoke-others', { currentPassword: value(f, 'verify') })
            }
          >
            <Field
              label="Verify password"
              name="verify"
              type="password"
              autoComplete="current-password"
              maxLength={128}
            />
          </Form>
        </details>
      )}
      <details>
        <summary>Change password</summary>
        <p>
          Use 12–128 characters. Changing your password signs you out everywhere and invalidates
          reset links.
        </p>
        <Form
          label="Change password and sign out"
          confirm="Change password and end all sessions?"
          run={async (f) => {
            const currentPassword = value(f, 'old'),
              newPassword = value(f, 'next');
            if (currentPassword === newPassword) throw new Error('Choose a different password.');
            if (value(f, 'confirm') !== newPassword) throw new Error('New passwords do not match.');
            await send('auth/password', { currentPassword, newPassword });
            window.location.replace('/login');
          }}
        >
          <Field
            label="Current password"
            type="password"
            name="old"
            autoComplete="current-password"
            maxLength={128}
          />
          <Field
            label="New password"
            type="password"
            name="next"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
          />
          <Field
            label="Repeat new password"
            type="password"
            name="confirm"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
          />
        </Form>
      </details>
    </>
  );
}

import crypto from 'crypto';
import type { Request, Response } from 'express';
import { baseUrl, findOrCreateGoogleUser, sameState, startSession } from '../services/auth.service';

export function startGoogleSignIn(req: Request, res: Response) {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return res.redirect('/?authError=' + encodeURIComponent(
      'Google sign-in is not configured yet. Add the client ID and secret to .env and restart.'
    ));
  }
  const state = crypto.randomBytes(16).toString('hex');
  req.session.oauthState = state;
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: `${baseUrl()}/auth/google/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  req.session.save((err) => {
    if (err) {
      console.error(err);
      return res.redirect('/?authError=' + encodeURIComponent('Could not start Google sign-in'));
    }
    res.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + params.toString());
  });
}

export async function googleCallback(req: Request, res: Response) {
  const fail = (message: string) => res.redirect('/?authError=' + encodeURIComponent(message));
  try {
    if (req.query.error) {
      return fail(req.query.error === 'access_denied' ? 'Google sign-in was cancelled' : 'Google sign-in was rejected');
    }
    if (!req.query.code || !sameState(req.query.state, req.session.oauthState)) {
      return fail('Google sign-in failed. Please try again.');
    }
    delete req.session.oauthState;

    const body = new URLSearchParams({
      code: String(req.query.code),
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
      redirect_uri: `${baseUrl()}/auth/google/callback`,
      grant_type: 'authorization_code',
    });
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const token = await tokenRes.json() as { access_token?: string; error_description?: string };
    if (!tokenRes.ok) throw new Error(token.error_description || 'Google sign-in was rejected');

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${token.access_token}` },
    });
    const profile = await profileRes.json() as { email?: string; email_verified?: boolean; sub?: string; name?: string };
    if (!profileRes.ok) throw new Error('Could not read the Google account');

    const row = await findOrCreateGoogleUser(profile);
    await startSession(req, row);
    res.redirect('/#dashboard');
  } catch (err) {
    console.error('Google sign-in failed:', err instanceof Error ? err.message : err);
    fail('Google sign-in failed. Please try again.');
  }
}

import { createClient } from '@supabase/supabase-js';

// Paste your Supabase Project URL & Anon Key here for real Google OAuth cloud saves
const SUPABASE_URL = 'https://YOUR_PROJECT_ID.supabase.co';
const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';

const isConfigured = !SUPABASE_URL.includes('YOUR_PROJECT_ID');
const supabase = isConfigured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

export let currentUser = null;

export async function signInWithGoogle(onAuthenticated) {
  if (!supabase) {
    currentUser = { id: 'demo_google_user', email: 'miner@gmail.com' };
    if (onAuthenticated) onAuthenticated(currentUser);
    return;
  }
  await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
}

export async function checkExistingSession(onAuthenticated) {
  if (!supabase) return;
  const { data } = await supabase.auth.getSession();
  if (data?.session?.user) {
    currentUser = data.session.user;
    if (onAuthenticated) onAuthenticated(currentUser);
  }
}

export async function loadCloudProfile(userId) {
  if (!supabase || !userId) return null;
  const { data } = await supabase.from('player_saves').select('*').eq('user_id', userId).single();
  return data || null;
}

export async function saveCloudProfile(userId, profileData) {
  if (!supabase || !userId) return;
  await supabase.from('player_saves').upsert({
    user_id: userId, coins: profileData.coins, best_score: profileData.bestScore,
    torch_lv: profileData.torchLv, medikits: profileData.medikits
  });
}
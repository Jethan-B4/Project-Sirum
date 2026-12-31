import type { User } from '@supabase/supabase-js';

export function identity(user?: Pick<User, 'id' | 'email' | 'user_metadata'>) {
  const data = user?.user_metadata;
  const name = [data?.full_name, data?.name, user?.email?.split('@')[0]]
    .find((value): value is string => typeof value === 'string' && !!value.trim());
  const avatar = [data?.avatar_url, data?.picture].find((value): value is string =>
    typeof value === 'string' && /^https:\/\/[^/\s]+\//i.test(value));
  return {
    name: user ? name?.trim() || 'Reader' : 'Guest',
    key: 'device.avatar.' + (user?.id ?? 'guest'),
    avatar,
  };
}

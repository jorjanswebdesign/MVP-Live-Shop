# MVP Live Shop

1. Create a Supabase project. Run `supabase/schema.sql` in the SQL Editor.
2. Google login: Authentication > Providers > Google (add the OAuth client ID and secret). Under URL Configuration, add `http://localhost:3000/dashboard` and your Vercel `/dashboard` URL.
3. `cp .env.example .env.local`, fill it in, then `npm install && npm run dev`.
4. Push to GitHub, import into Vercel, add the same env vars (set NEXT_PUBLIC_SITE_URL to your domain).

## Before real customers
- Orders, chat and receipt uploads are open to anyone. Add CAPTCHA and rate limits; fake orders can reserve all stock until you cancel them.
- Check payment in your GCash app. A receipt screenshot can be faked.
- Pricing on the landing page is a placeholder; plan limits and billing are not built.

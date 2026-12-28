# MVP Live Shop

1. Create a Supabase project. Run `supabase/schema.sql` in the SQL Editor.
2. Google login: Authentication > Providers > Google (add the OAuth client ID and secret). Under URL Configuration, add `http://localhost:3000/**` and `https://mvp-live-shop.vercel.app/**` (or your own production domain wildcard).
3. Run `supabase/customer-accounts.sql` after `schema.sql` to enable buyer accounts, profiles, avatar uploads and customer order history.\n4. `cp .env.example .env.local`, fill it in, then `npm install && npm run dev`.
5. Push to GitHub, import into Vercel, add the same env vars (set NEXT_PUBLIC_SITE_URL to your domain).\n\n## Customer accounts\n- Customer sign-in: `/customer/login` (Google OAuth).\n- Customer dashboard: `/customer` (profile editing, profile photo upload and order history).\n- Product cards include a `MINE NOW` action. Checkout requires a signed-in customer and stores the customer ID with the order.\n- Run `supabase/customer-accounts.sql` in Supabase SQL Editor before enabling customer checkout. Existing seller sign-in and `/dashboard` remain separate.

## Before real customers
- Orders, chat and receipt uploads are open to anyone. Add CAPTCHA and rate limits; fake orders can reserve all stock until you cancel them.
- Check payment in your GCash app. A receipt screenshot can be faked.
- Pricing on the landing page is a placeholder; plan limits and billing are not built.

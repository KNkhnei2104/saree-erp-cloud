# Saree Business Cloud ERP (Next.js + Supabase PostgreSQL)

## Quick Start & Cloud Deployment (5 Minutes)
1. **Create Supabase Project:** Sign up at https://supabase.com, create a new project, open **SQL Editor**, paste the contents of `supabase/migrations/001_initial_schema.sql`, and click **Run**.
2. **Copy Keys:** Go to **Project Settings -> API** in Supabase and copy `Project URL` and `anon public` key.
3. **Deploy Live URL on Vercel (Free):**
   - Upload this folder to a GitHub repository (or run `npx vercel` directly inside this folder).
   - Add environment variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - Vercel immediately gives you a live `https://your-saree-erp.vercel.app` link usable on mobile and desktop!

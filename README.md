This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy

Production runs on two Oracle Cloud servers in Mumbai (me-c and me-d) behind a free Oracle network load balancer. Caddy on each server handles HTTPS. The admin runs on both servers as a systemd service.

Every commit pushed to `production` is built and released to both servers automatically within a few minutes by `me-autodeploy`, a timer on me-c. The same timer deploys `development` (the default branch) to dev and `staging` to staging.

To ship a change, branch from `development` and open a PR into it. Once merged, it is on dev within minutes. When it works on dev, open a PR from `development` to `staging` and check it on staging. Then open a PR from `staging` to `production`. Never push to `production` directly. To undo a live change, revert it on `production`. The revert deploys itself.

Dev: https://majestic-escape-dev.duckdns.org. Staging: https://majestic-escape-staging.duckdns.org. For the other apps put `admin.`, `api.`, `chat.` or `support.` in front, for example https://admin.majestic-escape-dev.duckdns.org for this admin. The site and admin there ask for a login. The test accounts `guest@`, `host@` and `admin@majestic-escape-dev.test` (staging: `@majestic-escape-staging.test`) sign in with that environment's test code. The code works only for `.test` addresses and never on live. Ask the owner for the login and the code. No real email is sent, Razorpay is in test mode, KYC is simulated, photos go to separate test buckets, and each environment has its own database (a copy of live's listings with people's details removed). Details: the ops README linked below, sections "Auto-deploy" and "Dev and staging environments".

Settings and secrets live on the servers in `/etc/majestic/admin.env`, not in this repo. The release script copies that file into each build, so a change takes effect with the next release.

Server setup, the release script, rollback and auto-deploy are documented in the private ops repo: [majestic-escape-ops, `oracle/`](https://github.com/Majestic-Escape/majestic-escape-ops/tree/main/oracle).

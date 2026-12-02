# Deployment

StudyFlow builds to static assets in `dist`. The Vite project includes a `vercel.json` with the Vite preset, `npm ci` for installation, `npm run build` for the build, and `dist` as the output directory.

## Production check

```bash
npm ci
npm test
npm run build
npm run preview
```

Open the preview address and check navigation, timer, and storage in the production build.

## GitHub and Vercel

1. Publish the project source and lockfile to the intended GitHub repository. The repository ignore rules exclude dependencies, caches, generated builds, and temporary test artifacts.
2. Import the repository as a Vercel project. Select the directory containing `package.json` as the project root.
3. Use a supported Node.js release, such as 22.12+ on the 22.x line or 24.x. Build settings come from `vercel.json`. Environment variables are optional.
4. After deploying, open the Vercel-provided URL and verify a fresh session. To migrate local records, export a backup from the old origin and import it at the new one.

Sections use hash URLs such as `/#tasks`, so server-side route rewrites are unnecessary. Browser data belongs to the specific deployment origin and browser profile. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)

# SRM Full Stack Engineering Challenge Solution

This repository contains a complete Next.js full-stack submission for the SRM challenge:

- REST API endpoint: `POST /bfhl`
- Frontend: single-page UI to submit node lists and visualize the response

## Tech Stack

- Next.js 16 (App Router)
- TypeScript
- Node.js runtime

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create your environment file:

```bash
cp .env.example .env.local
```

3. Update identity fields in `.env.local` with your real values:

```env
BFHL_USER_ID=fullname_ddmmyyyy
BFHL_EMAIL_ID=your.college.email@domain
BFHL_COLLEGE_ROLL_NUMBER=your_roll_number
```

## Run Locally

```bash
npm run dev
```

- Frontend: `http://localhost:3000`
- API: `http://localhost:3000/bfhl`

## API Contract

### Endpoint

`POST /bfhl`

### Headers

`Content-Type: application/json`

### Request Body

```json
{
  "data": ["A->B", "A->C", "B->D"]
}
```

### Behavior Implemented

- Input validation for `X->Y` (single uppercase letters)
- Self-loop (`A->A`) treated as invalid
- Duplicate edge tracking in `duplicate_edges`
- Multi-parent handling: first parent wins, later parent edges dropped silently
- Multiple independent groups in `hierarchies`
- Cycle detection with `has_cycle: true` and empty `tree`
- Depth calculation for non-cyclic trees
- Summary generation:
  - `total_trees`
  - `total_cycles`
  - `largest_tree_root` (depth tie -> lexicographically smaller root)
- CORS enabled for cross-origin evaluator requests

## Build

```bash
npm run build
```

## Deploy

Deploy this Next.js app on Vercel/Render/Railway/Netlify.

After deployment:

- Hosted API base URL should serve `/bfhl`
- Hosted frontend URL should show the submission UI

## Notes

- Ensure `.env.local` in production has your real challenge identity values.
- Keep this repository public before sharing in the submission form.

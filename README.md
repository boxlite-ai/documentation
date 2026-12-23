# Mintlify Starter Kit

Use the starter kit to get your docs deployed and ready to customize.

Click the green **Use this template** button at the top of this repo to copy the Mintlify starter kit. The starter kit contains examples with

- Guide pages
- Navigation
- Customizations
- API reference pages
- Use of popular components

**[Follow the full quickstart guide](https://starter.mintlify.com/quickstart)**

## Development

To preview the site with the same Mintlify CLI as CI, use Node.js 24 and run these commands from the repository root.

```bash
npm ci --ignore-scripts
npm run dev
```

Open [the local preview](http://localhost:3000). See [frontend checks](CONTRIBUTING.md#frontend-checks) to test the build, links, quickstarts, accessibility and performance.

## Publishing changes

Install our GitHub app from your [dashboard](https://dashboard.mintlify.com/settings/organization/github-app) to propagate changes from your repo to your deployment. Changes are deployed to production automatically after pushing to the default branch.

## Need help?

### Troubleshooting

- To restore the CLI after a dependency change, run `npm ci --ignore-scripts`.
- If a page loads as a 404: Make sure you are running in a folder with a valid `docs.json`.

### Resources
- [Mintlify documentation](https://mintlify.com/docs)

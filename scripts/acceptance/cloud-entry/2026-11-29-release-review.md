# Cloud onboarding release review — 2026-11-29

Scope: Cloud homepage, Cloud versus open source, and code interpreter, deployment, and agent runtime quickstarts; associated navigation, Hermes startup instructions, and local-volume wording.

Editorial changes lead with the reader's job and concrete outcome. The comparison page now offers a scenario-based choice before primitive tables. Code interpreter explicitly connects its small verifiable calculation to data-processing tools; deployment explains sharing reports and applications beyond the laptop. Agent startup mechanics are collapsed behind an optional explanation. All three quickstarts link onward to their relevant capability documentation, including resource sizing, lifecycle, networking, Secrets, storage, and prepared environments.

All runnable code blocks in the three quickstarts match the previously accepted versions exactly. This review changes prose and navigation, not tested runtime behavior. Earlier acceptance limitations remain applicable, including the macOS ARM64 latest Node native-package mismatch for SDK examples. The agent runtime's TypeScript HTTP client has no native SDK dependency.

Integration starts from official main da37395 and preserves the independently published CI, MCP, subscription, and header-logo changes. Local unrelated files are not included by blanket staging.

Validation: no Card elements lacking href, empty Markdown links, empty href values, or href="#" placeholders in the five reviewed pages. Generated llms index, lint, structure, Mintlify build, and broken-link checks passed. Browser checks click all four homepage workload cards and verify the actual destination heading, including CI. The earlier missing-href category-card failure is explicitly covered.

import { Suspense } from "react";
import { GITHUB_PROFILE } from "@/lib/github-contributions";
import { contributionSnapshot, getGitHubContributions } from "@/lib/github-contributions.server";
import { ContributionCalendar } from "./ContributionCalendar";
import { LiveContributionCalendar } from "./LiveContributionCalendar";
import styles from "./GitHubActivity.module.css";

async function RefreshedCalendar() {
  const result = await getGitHubContributions();
  return <LiveContributionCalendar {...result} />;
}

export function GitHubActivity() {
  return (
    <section className={styles.activity} id="github" aria-labelledby="github-heading">
      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>GITHUB / OPEN SOURCE</p>
          <h3 id="github-heading">Code and contributions.</h3>
        </div>
        <a href={GITHUB_PROFILE} target="_blank" rel="noopener noreferrer">
          @se4thvin <span aria-hidden="true">↗</span>
        </a>
      </header>
      <Suspense fallback={<ContributionCalendar calendar={contributionSnapshot} source="snapshot" />}>
        <RefreshedCalendar />
      </Suspense>
      <ul className={styles.repositories} aria-label="Selected GitHub projects">
        <li>
          <a href={`${GITHUB_PROFILE}/comfrt-infringement-scan`} target="_blank" rel="noopener noreferrer">
            <h4>Marketplace infringement scanner</h4><span aria-hidden="true">↗</span>
          </a>
          <p>A brand-protection prototype that combines image similarity, text signals, and pricing context to rank marketplace listings, with explainable scores and results that stream into the interface.</p>
          <span>Next.js · TypeScript · Image analysis · SSE</span>
        </li>
        <li>
          <a href={`${GITHUB_PROFILE}/payment-service`} target="_blank" rel="noopener noreferrer">
            <h4>Subscription payment service</h4><span aria-hidden="true">↗</span>
          </a>
          <p>A Python backend exploring subscription billing, saved payment methods, and transaction history, with FastAPI routes, SQLAlchemy data models, and a QuickBooks integration.</p>
          <span>Python · FastAPI · SQLAlchemy · QuickBooks</span>
        </li>
      </ul>
    </section>
  );
}

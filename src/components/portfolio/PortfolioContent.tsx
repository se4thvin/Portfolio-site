import Image from "next/image";

import { DATA } from "@/data/resume";
import { AboutPhotos } from "./AboutPhotos";
import { GitHubActivity } from "./GitHubActivity";
import { MediaCarousel } from "./MediaCarousel";
import carousel from "./MediaCarousel.module.css";
import { TactileLink } from "./TactileLink";
import styles from "./PortfolioContent.module.css";

function OutwardArrow() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 18 18 6M6 6h12v12" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

function SectionLabel({ number, children }: { number: string; children: React.ReactNode }) {
  return <p className={styles.sectionLabel}><span>{number}</span>{children}</p>;
}
function ProjectMedia({ name, src, alt, position }: { name: string; src?: string; alt?: string; position?: string }) {
  if (src) {
    return (
      <div className={styles.projectMedia} data-project-media="">
        <Image src={src} alt={alt ?? name} fill sizes="(max-width: 1100px) 100vw, 50vw" style={{ objectPosition: position }} />
      </div>
    );
  }
  return (
    <div className={styles.projectMedia} data-project-media="" role="img" aria-label={`${name} — image placeholder`}>
      <span aria-hidden="true">{name}</span>
    </div>
  );
}

const toolkit = [
  { label: "AI and machine learning", values: ["Python", "PydanticAI", "TensorFlow", "RAG", "Transformers", "NLP", "Data Analysis"] },
  { label: "Web development", values: ["React", "Next.js", "TypeScript", "JavaScript", "Figma", "REST API"] },
  { label: "Systems and languages", values: ["C++", "Swift", "Java", "Distributed Systems", "XCode"] },
  { label: "Infrastructure and data", values: ["Docker", "AWS", "PostgreSQL", "MongoDB", "Git", "CI/CD"] },
];

export function PortfolioContent() {
  const mercor = DATA.work.find((role) => role.id === "mercor-ml-gpu")!;
  const series = DATA.work.find((role) => role.id === "series-founding")!;
  const apple = DATA.work.find((role) => role.id === "apple-core-os")!;
  const predictor = DATA.projects[0];
  const solfege = DATA.projects[1];
  const roles = DATA.work;

  return (
    <div className={styles.content} id="resume-content">

      <section className={styles.section} id="projects" aria-labelledby="selected-work-heading">
        <div className={styles.sectionHeading}>
          <SectionLabel number="01">SELECTED WORK</SectionLabel>
          <p>A selection of my professional work<br />and personal projects.</p>
        </div>
        <h2 id="selected-work-heading" className={styles.largeHeading}>Professional work<br /><span>and personal projects.</span></h2>

        <article className={styles.feature}>
          <div className={styles.featureCopy}>
            <p className={styles.eyebrow}>01 / MERCOR</p>
            <h3>{mercor.title}</h3>
            <p>At Mercor, I develop and optimize CUDA kernels for neural-network workloads, including softmax, reductions, and convolution pipelines. I validate numerical correctness and benchmark each kernel against reference implementations.</p>
            <div className={styles.tags}><span>CUDA</span><span>GPU performance</span></div>
            <div className={styles.roleNote}><span>{mercor.start} — {mercor.end}</span></div>
            <a href={mercor.href} target="_blank" rel="noopener noreferrer" className={styles.textLink}>Visit Mercor <OutwardArrow /></a>
          </div>
          <ProjectMedia name="Mercor" src="/mercor-gpu-graphic.png" alt="Diagram of a GPU softmax kernel: a tensor split across eight thread blocks, a reduction tree combining their results, and the resulting probability bars, with one highlighted path from the tensor to the tallest bar" />
        </article>

        <article className={`${styles.feature} ${styles.featureReverse}`}>
          <div className={styles.featureCopy}>
            <p className={styles.eyebrow}>02 / SERIES</p>
            <h3>{series.title}</h3>
            <p>{series.description}</p>
            <div className={styles.tags}><span>Agentic systems</span><span>Platform engineering</span></div>
            <div className={styles.roleNote}><span>{series.start} — {series.end}</span></div>
            <a href={series.href} target="_blank" rel="noopener noreferrer" className={styles.textLink}>Visit Series <OutwardArrow /></a>
          </div>
          <MediaCarousel
            name="Series"
            slides={[
              { key: "logo", label: "Series logo", content: <div className={carousel.logoSlide} role="img" aria-label="Series logo"><span className={carousel.logoMark} aria-hidden="true">S<span>_</span></span></div> },
              { key: "team", label: "The Series team", content: <Image src="/series-team.jpg" alt="The Series team taking a group selfie in an elevator" fill sizes="(max-width: 1100px) 100vw, 50vw" style={{ objectPosition: "center 45%" }} /> },
            ]}
          />
        </article>

        <article className={styles.feature}>
          <div className={styles.featureCopy}>
            <p className={styles.eyebrow}>03 / APPLE</p>
            <h3>{apple.title}</h3>
            <p>On Apple&apos;s Core OS team, I developed system daemons and shared frameworks used across iOS, macOS, watchOS, and tvOS. The work included improving performance, supporting on-device inference, and testing changes across platforms.</p>
            <div className={styles.tags}><span>Core OS</span><span>Systems engineering</span></div>
            <div className={styles.roleNote}><span>{apple.start} — {apple.end}</span></div>
            <a href="#work" className={styles.textLink}>Read about the role <OutwardArrow /></a>
          </div>
          <ProjectMedia name="Core OS" src="/core-os-graphic.png" alt="Diagram of a software stack: a kernel layer, a row of system daemons with child processes, shared framework layers, and four platform screens, with one highlighted path running from the kernel up to every platform" />
        </article>

        <div className={styles.projectPair}>
          <article className={styles.project}>
            <ProjectMedia name="S&P 500" src={predictor.image} alt="Streamlit app for the S&P 500 predictor showing model settings, a dataset preview and validation metrics" position="top" />
            <div className={styles.projectCopy}>
              <p className={styles.eyebrow}>04 / PERSONAL PROJECT</p>
              <h3>Exploring S&amp;P 500 predictions.</h3>
              <p>I built a Python pipeline that uses historical market data to explore S&amp;P 500 price movements. It engineers price-based features and evaluates a Random Forest classifier with time-series cross-validation. A Streamlit app presents the results.</p>
              <div className={styles.projectBottom}><span>Python · Scikit-learn · Streamlit</span><a href={predictor.href} target="_blank" rel="noopener noreferrer" aria-label={`Open ${predictor.title}`}><OutwardArrow /></a></div>
            </div>
          </article>
          <article className={styles.project}>
            <ProjectMedia name="Solfège" src={solfege.image} alt="Live camera feed with hand landmarks recognizing the solfège signs Do and Re" />
            <div className={styles.projectCopy}>
              <p className={styles.eyebrow}>05 / PERSONAL PROJECT</p>
              <h3>Recognizing solfège hand gestures.</h3>
              <p>This project recognizes solfège hand signs from a live camera feed. MediaPipe extracts hand landmarks, which are normalized and passed to a neural network to identify the corresponding syllable.</p>
              <div className={styles.projectBottom}><span>Python · MediaPipe · TensorFlow</span><a href={solfege.href} target="_blank" rel="noopener noreferrer" aria-label={`View ${solfege.title} source`}><OutwardArrow /></a></div>
            </div>
          </article>
        </div>

        <div className={styles.moreWork}>
          <span>Other projects</span>
          <a href={DATA.projects[2].href} target="_blank" rel="noopener noreferrer">Spotify data visualizer <OutwardArrow /></a>
          <a href={DATA.contact.social.GitHub.url} target="_blank" rel="noopener noreferrer">More on GitHub <OutwardArrow /></a>
        </div>
        <GitHubActivity />
      </section>

      <section className={`${styles.section} ${styles.experience}`} id="work" aria-labelledby="experience-heading">
        <div className={styles.sectionAside}>
          <SectionLabel number="02">EXPERIENCE</SectionLabel>
          <h2 id="experience-heading">Where I&apos;ve<br />worked.</h2>
          <p>My experience includes early-stage companies, systems engineering, and machine-learning projects.</p>
        </div>
        <ol className={styles.timeline}>
          {roles.map((role, index) => (
            <li key={role.id}>
              <div className={styles.timelineMark}><span>{String(index + 1).padStart(2, "0")}</span></div>
              <div className={styles.timelineBody}>
                <div className={styles.timelineTop}>
                  {role.href ? <a href={role.href} target="_blank" rel="noopener noreferrer"><h3>{role.company}</h3><OutwardArrow /></a> : <h3>{role.company}</h3>}
                  <span>{role.start} — {role.end}</span>
                </div>
                <p className={styles.jobTitle}>{role.title}</p>
                <div className={styles.jobMeta}>
                  <span>{role.location}</span>
                  {role.badges.map((badge) => <span key={badge}>{badge}</span>)}
                </div>
                <details className={styles.roleDetails}>
                  <summary>Read about this role <span aria-hidden="true">+</span></summary>
                  <p>{role.description}</p>
                </details>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={`${styles.section} ${styles.about}`} id="about" aria-labelledby="approach-heading">
        <div className={styles.sectionAside}>
          <SectionLabel number="03">ABOUT ME</SectionLabel>
          <AboutPhotos />
        </div>
        <div className={styles.aboutCopy}>
          <h2 id="approach-heading">My background<br /><em>and what I work on.</em></h2>
          <div className={styles.twoColumns}>
            <p>I&apos;m {DATA.name}, a software engineer based in Dallas and a Computer Science and Computer Engineering student at the University of Texas at Dallas. I&apos;m interested in how AI and ML can be used to make the world a better place.</p>
            <p>At Coursebite, I lead full-stack development and the technical direction of an AI education platform. At Mercor, I develop and optimize CUDA kernels for neural-network workloads. My work at Series ranged from agentic systems and API gateways to the scaling challenges of early growth. Previously, I worked on Apple&apos;s Core OS team, developing system daemons and shared frameworks across Apple platforms.</p>
          </div>
          <a href="#work" className={styles.textLink}>Read about my experience <OutwardArrow /></a>
        </div>
      </section>

      <section className={`${styles.section} ${styles.learning}`} id="education" aria-labelledby="learning-heading">
        <div className={styles.sectionAside}>
          <SectionLabel number="04">EDUCATION &amp; SKILLS</SectionLabel>
          <h2 id="learning-heading">Education and<br />technical skills.</h2>
        </div>
        <div>
          {DATA.education.map((education) => (
            <div className={styles.education} key={education.school}>
              <div><h3>{education.school}</h3><p>{education.degree}</p></div>
              <span>{education.start} — {education.end}</span>
            </div>
          ))}
          <div className={styles.toolkit} id="skills">
            {toolkit.map((group) => (
              <div key={group.label}>
                <h3>{group.label}</h3>
                <p>{group.values.filter((value) => DATA.skills.some((skill) => skill === value)).join(" / ")}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.contact}`} id="contact" aria-labelledby="contact-heading">
        <div className={styles.sectionHeading}><SectionLabel number="05">CONTACT</SectionLabel><span>For questions about my work or a project you&apos;d like to discuss,<br />send me a message.</span></div>
        <TactileLink className={styles.contactTitle} href={`mailto:${DATA.contact.email}`}>
          <h2 id="contact-heading">You can reach<br /><span>me by email.</span></h2>
          <span className={styles.contactArrow}><OutwardArrow /></span>
        </TactileLink>
        <div className={styles.contactBottom}>
          <a className={styles.email} href={`mailto:${DATA.contact.email}`}>{DATA.contact.email}</a>
          <div>
            <a href={DATA.contact.social.LinkedIn.url} target="_blank" rel="noopener noreferrer">LinkedIn <OutwardArrow /></a>
            <a href={DATA.contact.social.GitHub.url} target="_blank" rel="noopener noreferrer">GitHub <OutwardArrow /></a>
          </div>
        </div>
      </section>

      <footer className={styles.footer}>
        <span>© {new Date().getFullYear()} {DATA.name}</span>
        <span>Built with Next.js and Three.js.</span>
        <a href="#home">Back to the beginning ↑</a>
      </footer>
    </div>
  );
}

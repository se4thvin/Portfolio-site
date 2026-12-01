import { Icons } from "@/components/icons";

export const DATA = {
  name: "Sethvin Nanayakkara",
  initials: "SN",
  url: "https://sethvin.dev",
  location: "Dallas, TX",
  locationLink: "https://www.google.com/maps/place/dallas+tx",
  description:
    "Sethvin Nanayakkara — full-stack, product, and machine learning engineer. End-to-end system ownership, 0-to-1 products, and agentic systems, with experience at Series and Apple.",
  summary:
    "Computer Science and Computer Engineering student at UT Dallas. I take end-to-end ownership of systems and build products from 0 to 1, with experience in agentic systems and machine learning. I'm interested in how AI and ML can be used to make the world a better place.",
  avatarUrl: "/me.jpeg",
  skills: [
    "Python",
    "C++",
    "CUDA",
    "Swift",
    "JavaScript",
    "TypeScript",
    "Java",
    "Next.js",
    "React",
    "Figma",
    "TensorFlow",
    "RAG",
    "Transformers",
    "PydanticAI",
    "Docker",
    "AWS",
    "PostgreSQL",
    "MongoDB",
    "Git",
    "XCode",
    "REST API",
    "NLP",
    "Data Analysis",
    "Distributed Systems",
    "CI/CD",
  ],
  contact: {
    email: "nanasethvin@gmail.com",
    tel: "+1(512)-591-3935",
    social: {
      GitHub: {
        name: "GitHub",
        url: "https://github.com/se4thvin",
        icon: Icons.github,

        navbar: true,
      },
      LinkedIn: {
        name: "LinkedIn",
        url: "https://www.linkedin.com/in/sethvin/",
        icon: Icons.linkedin,

        navbar: true,
      },
      email: {
        name: "Send Email",
        url: "mailto:nanasethvin@gmail.com",
        icon: Icons.email,

        navbar: false,
      },
    },
  },

  work: [
    {
      id: "mercor-ml-gpu",
      company: "Mercor",
      badges: ["Contract"],
      href: "https://mercor.com",
      location: "New York, NY (Hybrid)",
      title: "ML GPU Engineer",
      start: "August 2026",
      end: "Present",
      description:
        "I develop and optimize CUDA kernels for tensor operations and neural-network workloads, including softmax, reductions, and convolution pipelines. I also design GPU programming tasks and technical prompts with clear implementation requirements and evaluation criteria, and I validate numerical correctness and benchmark kernel performance against reference implementations, with a focus on accuracy and computational efficiency.",
    },
    {
      id: "coursebite-principal",
      company: "CourseBite.ai",
      badges: [],
      href: "", // not linked, at Seth's request
      location: "Dallas, TX",
      title: "Principal Member of Technical Staff",
      logoUrl: "/courseBite.svg",
      start: "March 2025",
      end: "Present",
      description:
        "I lead the technical direction and full-stack development of Coursebite's AI education platform. My work spans a FastAPI, Python, and PostgreSQL backend, a React and Tailwind CSS frontend, AI integration, authentication, and subscriptions. I also work on the engineering roadmap, development practices, and mentoring the team.",
    },
    {
      id: "series-founding",
      company: "Series.so",
      badges: [],
      href: "https://series.so",
      location: "Manhattan, NY",
      title: "Founding Engineer",
      logoUrl: "/series.svg",
      start: "July 2025",
      end: "July 2026",
      description:
        "As a Founding Engineer at Series, I worked across the full stack—from designing interfaces in Figma and building backend API gateways to fixing agent handoffs and protecting the platform from cyberattacks.",
    },
    {
      id: "coursebite-frontend",
      company: "CourseBite.ai",
      badges: [],
      href: "", // not linked, at Seth's request
      location: "Dallas, TX",
      title: "Lead Frontend Engineer",
      logoUrl: "/courseBite.svg",
      start: "July 2023",
      end: "April 2025",
      description:
        "I led frontend development using React, Tailwind CSS, and MagicUI, building responsive interfaces for the education platform. I worked with the backend team on FastAPI integration, established reusable component patterns, and helped improve accessibility, testing, and deployment workflows.",
    },
    {
      id: "apple-core-os",
      company: "Apple",
      href: "https://www.apple.com",
      badges: ["Core OS Team"],
      location: "Seattle, WA",
      title: "SWE — Core OS Team",
      logoUrl: "/Apple.png",
      start: "May 2024",
      end: "August 2024",
      description:
        "I worked on system daemons and shared frameworks for iOS, macOS, watchOS, and tvOS. My responsibilities included improving performance, supporting on-device inference, expanding tests, and fixing cross-platform issues. I also provided design guidance to other teams.",
    },
    {
      id: "apple-college",
      company: "Apple",
      href: "https://www.apple.com",
      badges: [],
      location: "Dallas, TX",
      title: "Apple College Intern",
      logoUrl: "/Apple.png",
      start: "February 2023",
      end: "December 2024",
      description:
        "I worked at Apple as a College Intern from February 2023 to December 2024, alongside my university studies.",
    },
    {
      id: "vintage-intern",
      company: "Vintage IT",
      href: "https://vintageits.com",
      badges: [],
      location: "Austin, TX",
      title: "SWE Intern",
      logoUrl: "/vintageIT.jpeg",
      start: "May 2023",
      end: "August 2023",
      description:
        "I worked on an NLP training pipeline and tuned models to improve their predictions. I also built a React web application and REST API, used Docker and AWS to deploy services, and analyzed the results of language-processing experiments.",
    },
    {
      id: "utd-research",
      company: "University of Texas at Dallas",
      href: "https://utdallas.edu",
      badges: [],
      location: "Dallas, TX",
      title: "Undergraduate CS Research",
      logoUrl: "/utdLogo.jpeg",
      start: "January 2023",
      end: "May 2023",
      description:
        "I worked with Prof. Thiru on AWS cloud systems.",
    },
    {
      id: "ea-intern",
      company: "Electronic Arts",
      href: "https://www.ea.com",
      badges: [],
      location: "Austin, TX",
      title: "SWE Intern",
      start: "May 2021",
      end: "August 2021",
      description:
        "I worked with C++, Java, Kotlin, and p5.js on 3D assets, AI systems, and software projects. I also led a team project that used JavaScript mini-games to explain climate change.",
    },
  ],
  education: [
    {
      school: "University of Texas at Dallas",
      href: "https://utdallas.edu",
      degree: "B.S. Computer Science & B.S. Computer Engineering",
      logoUrl: "/utdLogo.jpeg",
      start: "2022",
      end: "May 2027",
    },
    {
      school: "International Baccalaureate",
      href: "https://ibo.org",
      degree: "IB Diploma",
      logoUrl: "/ib.png",
      start: "2018",
      end: "2022",
    },
  ],
  projects: [
    {
      title: "S&P 500 Machine Learning Predictor",
      href: "https://stock-prediction-z3na7gm9kcjwcxkaazaqyq.streamlit.app",
      active: true,
      dates: "April 2024 - June 2024",
      description:
        "Developed a machine learning pipeline to predict S&P 500 price movements using historical data fetched via yfinance library. Engineered dynamic features such as Close_ratio indicators to capture market trends. Built and evaluated models with Time-Series Cross-Validation, optimizing for Precision, Recall, F1-Score, and ROC-AUC metrics. Leveraged a Random Forest Classifier to deliver actionable insights, improving decision-making accuracy for users.",
      technologies: [
        "Python",
        "Jupyter Notebook",
        "Scikit-learn",
        "yfinance",
        "Pandas",
        "Streamlit",
      ],
      links: [
        {
          type: "App",
          href: "https://stock-prediction-z3na7gm9kcjwcxkaazaqyq.streamlit.app",
          icon: <Icons.globe className="size-3" />,
        },
      ],
      image: "/stockPredPic.png",
      video:
        "",
    },
    {
      title: "Dynamic Solfége Gesture Recognition",
      href: "https://github.com/se4thvin/Dynamic-Solfege-Detection",
      active: true,
      dates: "January 2025 - November 2024",
      description:
        "Designed and implemented a real-time hand gesture recognition system for detecting solfège syllables. Leveraging Google MediaPipe for robust handmark detection, the project normalizes landmark coordinates as neural network inputs-reducing the need for large training datasets. Analyzed system performance and implemented improvements, resulting in a smoother user experience. Led regular code reviews, debugging, and performance tuning, maintaining high code quality and system reliability.",
      technologies: [
        "Python",
        "OpenCV",
        "TensorFlow",
        "Google MediaPipe",
      ],
      links: [
        {
          type: "Source",
          href: "https://github.com/se4thvin/Dynamic-Solfege-Detection",
          icon: <Icons.github className="size-3" />,
        },
      ],
      image: "/solfRecog.png",
      video: "",
    },
    {
      title: "Spotify top 1000 songs data visiualizer",
      href: "https://github.com/se4thvin/Python-Data-Visualizer",
      active: true,
      dates: "2024",
      description:
        "Takes in a dataset and display visually using matplotlib, pandas, or other graphical plotting library.",
      technologies: [
        "Python",
        "Jupyter Notebook",
        "Pandas",
        "Matplotlib",
      ],
      links: [
        {
          type: "Source",
          href: "https://github.com/se4thvin/Python-Data-Visualizer",
          icon: <Icons.github className="size-3" />,
        },
      ],
      image: "/pythonDataVis.png",
      video: "",
    },
    {
      title: "Portfolio Site",
      href: "https://sethvin.dev",
      active: true,
      dates: "2025",
      description:
        "My react based portfolio",
      technologies: [
        "Next.js",
        "Typescript",
      ],
      links: [
        {
          type: "Website",
          href: "https://sethvin.dev",
          icon: <Icons.globe className="size-3" />,
        },
      ],
      image: "/portfolioSite.png",
      video:
        "",
    },
  ],
  // hackathons: [
  //   {
  //     title: "Hack Western 5",
  //     dates: "November 23rd - 25th, 2018",
  //     location: "London, Ontario",
  //     description:
  //       "Developed a mobile application which delivered bedtime stories to children using augmented reality.",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/hack-western.png",
  //     mlh: "https://s3.amazonaws.com/logged-assets/trust-badge/2019/mlh-trust-badge-2019-white.svg",
  //     links: [],
  //   },
  //   {
  //     title: "Hack The North",
  //     dates: "September 14th - 16th, 2018",
  //     location: "Waterloo, Ontario",
  //     description:
  //       "Developed a mobile application which delivers university campus wide events in real time to all students.",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/hack-the-north.png",
  //     mlh: "https://s3.amazonaws.com/logged-assets/trust-badge/2019/mlh-trust-badge-2019-white.svg",
  //     links: [],
  //   },
  //   {
  //     title: "FirstNet Public Safety Hackathon",
  //     dates: "March 23rd - 24th, 2018",
  //     location: "San Francisco, California",
  //     description:
  //       "Developed a mobile application which communcicates a victims medical data from inside an ambulance to doctors at hospital.",
  //     icon: "public",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/firstnet.png",
  //     links: [],
  //   },
  //   {
  //     title: "DeveloperWeek Hackathon",
  //     dates: "February 3rd - 4th, 2018",
  //     location: "San Francisco, California",
  //     description:
  //       "Developed a web application which aggregates social media data regarding cryptocurrencies and predicts future prices.",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/developer-week.jpg",
  //     links: [
  //       {
  //         title: "Github",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/cryptotrends/cryptotrends",
  //       },
  //     ],
  //   },
  //   {
  //     title: "HackDavis",
  //     dates: "January 20th - 21st, 2018",
  //     location: "Davis, California",
  //     description:
  //       "Developed a mobile application which allocates a daily carbon emission allowance to users to move towards a sustainable environment.",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/hack-davis.png",
  //     win: "Best Data Hack",
  //     mlh: "https://s3.amazonaws.com/logged-assets/trust-badge/2018/white.svg",
  //     links: [
  //       {
  //         title: "Devpost",
  //         icon: <Icons.globe className="h-4 w-4" />,
  //         href: "https://devpost.com/software/my6footprint",
  //       },
  //       {
  //         title: "ML",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/Wallet6/my6footprint-machine-learning",
  //       },
  //       {
  //         title: "iOS",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/Wallet6/CarbonWallet",
  //       },
  //       {
  //         title: "Server",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/Wallet6/wallet6-server",
  //       },
  //     ],
  //   },
  //   {
  //     title: "ETH Waterloo",
  //     dates: "October 13th - 15th, 2017",
  //     location: "Waterloo, Ontario",
  //     description:
  //       "Developed a blockchain application for doctors and pharmacists to perform trustless transactions and prevent overdosage in patients.",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/eth-waterloo.png",
  //     links: [
  //       {
  //         title: "Organization",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/ethdocnet",
  //       },
  //     ],
  //   },
  //   {
  //     title: "Hack The North",
  //     dates: "September 15th - 17th, 2017",
  //     location: "Waterloo, Ontario",
  //     description:
  //       "Developed a virtual reality application allowing users to see themselves in third person.",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/hack-the-north.png",
  //     mlh: "https://s3.amazonaws.com/logged-assets/trust-badge/2017/white.svg",
  //     links: [
  //       {
  //         title: "Streamer Source",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/justinmichaud/htn2017",
  //       },
  //       {
  //         title: "Client Source",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/dillionverma/RTSPClient",
  //       },
  //     ],
  //   },
  //   {
  //     title: "Hack The 6ix",
  //     dates: "August 26th - 27th, 2017",
  //     location: "Toronto, Ontario",
  //     description:
  //       "Developed an open platform for people shipping items to same place to combine shipping costs and save money.",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/hack-the-6ix.jpg",
  //     mlh: "https://s3.amazonaws.com/logged-assets/trust-badge/2017/white.svg",
  //     links: [
  //       {
  //         title: "Source",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/ShareShip/ShareShip",
  //       },
  //       {
  //         title: "Site",
  //         icon: <Icons.globe className="h-4 w-4" />,
  //         href: "https://share-ship.herokuapp.com/",
  //       },
  //     ],
  //   },
  //   {
  //     title: "Stupid Hack Toronto",
  //     dates: "July 23rd, 2017",
  //     location: "Toronto, Ontario",
  //     description:
  //       "Developed a chrome extension which tracks which facebook profiles you have visited and immediately texts your girlfriend if you visited another girls page.",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/stupid-hackathon.png",
  //     links: [
  //       {
  //         title: "Source",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/nsagirlfriend/nsagirlfriend",
  //       },
  //     ],
  //   },
  //   {
  //     title: "Global AI Hackathon - Toronto",
  //     dates: "June 23rd - 25th, 2017",
  //     location: "Toronto, Ontario",
  //     description:
  //       "Developed a python library which can be imported to any python game and change difficulty of the game based on real time emotion of player. Uses OpenCV and webcam for facial recognition, and a custom Machine Learning Model trained on a [Kaggle Emotion Dataset](https://www.kaggle.com/c/challenges-in-representation-learning-facial-expression-recognition-challenge/leaderboard) using [Tensorflow](https://www.tensorflow.org/Tensorflow) and [Keras](https://keras.io/). This project recieved 1st place prize at the Global AI Hackathon - Toronto and was also invited to demo at [NextAI Canada](https://www.nextcanada.com/next-ai).",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/global-ai-hackathon.jpg",
  //     win: "1st Place Winner",
  //     links: [
  //       {
  //         title: "Article",
  //         icon: <Icons.globe className="h-4 w-4" />,
  //         href: "https://syncedreview.com/2017/06/26/global-ai-hackathon-in-toronto/",
  //       },
  //       {
  //         title: "Source",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/TinySamosas/",
  //       },
  //     ],
  //   },
  //   {
  //     title: "McGill AI for Social Innovation Hackathon",
  //     dates: "June 17th - 18th, 2017",
  //     location: "Montreal, Quebec",
  //     description:
  //       "Developed realtime facial microexpression analyzer using AI",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/ai-for-social-good.jpg",
  //     links: [],
  //   },
  //   {
  //     title: "Open Source Circular Economy Days Hackathon",
  //     dates: "June 10th, 2017",
  //     location: "Toronto, Ontario",
  //     description:
  //       "Developed a custom admin interface for food waste startup <a href='http://genecis.co/'>Genecis</a> to manage their data and provide analytics.",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/open-source-circular-economy-days.jpg",
  //     win: "1st Place Winner",
  //     links: [
  //       {
  //         title: "Source",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/dillionverma/genecis",
  //       },
  //     ],
  //   },
  //   {
  //     title: "Make School's Student App Competition 2017",
  //     dates: "May 19th - 21st, 2017",
  //     location: "International",
  //     description: "Improved PocketDoc and submitted to online competition",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/make-school-hackathon.png",
  //     win: "Top 10 Finalist | Honourable Mention",
  //     links: [
  //       {
  //         title: "Medium Article",
  //         icon: <Icons.globe className="h-4 w-4" />,
  //         href: "https://medium.com/make-school/the-winners-of-make-schools-student-app-competition-2017-a6b0e72f190a",
  //       },
  //       {
  //         title: "Devpost",
  //         icon: <Icons.globe className="h-4 w-4" />,
  //         href: "https://devpost.com/software/pocketdoc-react-native",
  //       },
  //       {
  //         title: "YouTube",
  //         icon: <Icons.youtube className="h-4 w-4" />,
  //         href: "https://www.youtube.com/watch?v=XwFdn5Rmx68",
  //       },
  //       {
  //         title: "Source",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/dillionverma/pocketdoc-react-native",
  //       },
  //     ],
  //   },
  //   {
  //     title: "HackMining",
  //     dates: "May 12th - 14th, 2017",
  //     location: "Toronto, Ontario",
  //     description: "Developed neural network to optimize a mining process",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/hack-mining.png",
  //     links: [],
  //   },
  //   {
  //     title: "Waterloo Equithon",
  //     dates: "May 5th - 7th, 2017",
  //     location: "Waterloo, Ontario",
  //     description:
  //       "Developed Pocketdoc, an app in which you take a picture of a physical wound, and the app returns common solutions or cures to the injuries or diseases.",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/waterloo-equithon.png",
  //     links: [
  //       {
  //         title: "Devpost",
  //         icon: <Icons.globe className="h-4 w-4" />,
  //         href: "https://devpost.com/software/pocketdoc-react-native",
  //       },
  //       {
  //         title: "YouTube",
  //         icon: <Icons.youtube className="h-4 w-4" />,
  //         href: "https://www.youtube.com/watch?v=XwFdn5Rmx68",
  //       },
  //       {
  //         title: "Source",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/dillionverma/pocketdoc-react-native",
  //       },
  //     ],
  //   },
  //   {
  //     title: "SpaceApps Waterloo",
  //     dates: "April 28th - 30th, 2017",
  //     location: "Waterloo, Ontario",
  //     description:
  //       "Developed Earthwatch, a web application which allows users in a plane to virtually see important points of interest about the world below them. They can even choose to fly away from their route and then fly back if they choose. Special thanks to CesiumJS for providing open source world and plane models.",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/space-apps.png",
  //     links: [
  //       {
  //         title: "Source",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/dillionverma/earthwatch",
  //       },
  //     ],
  //   },
  //   {
  //     title: "MHacks 9",
  //     dates: "March 24th - 26th, 2017",
  //     location: "Ann Arbor, Michigan",
  //     description:
  //       "Developed Super Graphic Air Traffic, a VR website made to introduce people to the world of air traffic controlling. This project was built completely using THREE.js as well as a node backend server.",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/mhacks-9.png",
  //     mlh: "https://s3.amazonaws.com/logged-assets/trust-badge/2017/white.svg",
  //     links: [
  //       {
  //         title: "Source",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/dillionverma/threejs-planes",
  //       },
  //     ],
  //   },
  //   {
  //     title: "StartHacks I",
  //     dates: "March 4th - 5th, 2017",
  //     location: "Waterloo, Ontario",
  //     description:
  //       "Developed at StartHacks 2017, Recipic is a mobile app which allows you to take pictures of ingredients around your house, and it will recognize those ingredients using ClarifAI image recognition API and return possible recipes to make. Recipic recieved 1st place at the hackathon for best pitch and hack.",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/starthacks.png",
  //     win: "1st Place Winner",
  //     mlh: "https://s3.amazonaws.com/logged-assets/trust-badge/2017/white.svg",
  //     links: [
  //       {
  //         title: "Source (Mobile)",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/mattBlackDesign/recipic-ionic",
  //       },
  //       {
  //         title: "Source (Server)",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/mattBlackDesign/recipic-rails",
  //       },
  //     ],
  //   },
  //   {
  //     title: "QHacks II",
  //     dates: "February 3rd - 5th, 2017",
  //     location: "Kingston, Ontario",
  //     description:
  //       "Developed a mobile game which enables city-wide manhunt with random lobbies",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/qhacks.png",
  //     mlh: "https://s3.amazonaws.com/logged-assets/trust-badge/2017/white.svg",
  //     links: [
  //       {
  //         title: "Source (Mobile)",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/dillionverma/human-huntr-react-native",
  //       },
  //       {
  //         title: "Source (API)",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/mattBlackDesign/human-huntr-rails",
  //       },
  //     ],
  //   },
  //   {
  //     title: "Terrible Hacks V",
  //     dates: "November 26th, 2016",
  //     location: "Waterloo, Ontario",
  //     description:
  //       "Developed a mock of Windows 11 with interesting notifications and functionality",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/terrible-hacks-v.png",
  //     links: [
  //       {
  //         title: "Source",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/justinmichaud/TerribleHacks2016-Windows11",
  //       },
  //     ],
  //   },
  //   {
  //     title: "Portal Hackathon",
  //     dates: "October 29, 2016",
  //     location: "Kingston, Ontario",
  //     description:
  //       "Developed an internal widget for uploading assignments using Waterloo's portal app",
  //     image:
  //       "https://pub-83c5db439b40468498f97946200806f7.r2.dev/hackline/portal-hackathon.png",
  //     links: [
  //       {
  //         title: "Source",
  //         icon: <Icons.github className="h-4 w-4" />,
  //         href: "https://github.com/UWPortalSDK/crowmark",
  //       },
  //     ],
  //   },
  // ],
} as const;

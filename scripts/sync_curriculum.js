import fs from 'fs';
import path from 'path';

const DB_FILE = path.resolve(process.cwd(), 'data/deplorix_db.json');
const raw = fs.readFileSync(DB_FILE, 'utf-8');
const db = JSON.parse(raw);

// 1. Ensure courses has crs_06 (UI/UX Design)
if (!db.courses.some(c => c.id === 'crs_06')) {
  db.courses.push({
    id: 'crs_06',
    title: 'UI/UX Design & Product Prototyping Course',
    slug: 'ui-ux-design-prototyping',
    description: 'Figma mastery, design systems, UX research, wireframing, high-fidelity prototypes, usability testing, and interactive micro-animations.',
    duration: '12 Weeks',
    level: 'Starter / Intermediate',
    status: 'PUBLISHED',
    modules_count: 4,
    lessons_count: 12,
    total_enrolled: 18,
    fee: 3800,
    thumbnail: '/src/assets/images/cert_seal_gold_1790700105865.jpg',
    created_at: '2026-02-01T00:00:00Z',
  });
}

// 2. Define comprehensive modules for ALL courses
const allModules = [
  // crs_01: Cloud Software Engineering
  {
    id: 'mod_01',
    course_id: 'crs_01',
    order: 1,
    title: 'Modern Architecture & Strict TypeScript Engineering',
    description: 'Foundations of resilient distributed software, strict TypeScript compilation, monorepos, and clean domain design.',
    objectives: [
      'Master TypeScript 5 strict type checking, conditional types, and branded primitives',
      'Implement enterprise domain-driven hexagonal folder structures',
      'Configure ESLint, Prettier, and Husky git pre-commit safety hooks'
    ],
    quiz_id: 'quiz_01',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_02',
    course_id: 'crs_01',
    order: 2,
    title: 'High-Throughput Node.js & Reactive Express Services',
    description: 'Non-blocking I/O event loop deep-dive, clustering, worker threads, stream processing, and graceful shutdown handling.',
    objectives: [
      'Profile Node.js V8 heap allocations and prevent async memory leaks',
      'Implement structured Pino JSON logging with distributed request-id tracing',
      'Design fault-tolerant error boundaries with automated process watchdog restarts'
    ],
    quiz_id: 'quiz_02',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_03',
    course_id: 'crs_01',
    order: 3,
    title: 'PostgreSQL Relational Storage, Indexes & Concurrency',
    description: 'ACID guarantees, multi-version concurrency control (MVCC), composite B-tree indexes, query plan EXPLAIN ANALYZE, and migrations.',
    objectives: [
      'Design normalized 3NF schemas with foreign key cascading and check constraints',
      'Diagnose sequential table scans and optimize slow query latency under 15ms',
      'Implement repeatable database migration scripts with rollback safeguards'
    ],
    quiz_id: 'quiz_03',
    has_career_checklist: true,
    lessons_count: 4,
  },
  {
    id: 'mod_04',
    course_id: 'crs_01',
    order: 4,
    title: 'Cloud Infrastructure, Docker & Production Observability',
    description: 'Multi-stage Docker builds, non-root user containers, Prometheus metrics instrumentation, Grafana dashboards, and CI/CD automation.',
    objectives: [
      'Build lightweight scratch/alpine container images with zero CVE vulnerabilities',
      'Instrument HTTP request duration histogram metrics and RED telemetry',
      'Create GitHub Actions pipelines with lint, unit test, build, and automated registry pushes'
    ],
    quiz_id: 'quiz_04',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_05',
    course_id: 'crs_01',
    order: 5,
    title: 'Production Capstone & Architectural Board Defense',
    description: 'End-to-end full-stack SaaS platform deployment, disaster recovery simulation, load testing at 10,000 req/sec, and faculty defense.',
    objectives: [
      'Execute high-concurrency load testing with k6 and tune connection pool sizing',
      'Demonstrate zero-downtime database migrations and automated health checks',
      'Defend architectural choices before the academic technical board'
    ],
    quiz_id: 'quiz_05',
    has_career_checklist: true,
    lessons_count: 3,
  },

  // crs_02: Java Full-Stack Developer Course
  {
    id: 'mod_java_01',
    course_id: 'crs_02',
    order: 1,
    title: 'Core Java 21, OOP Mastery & JVM Internals',
    description: 'Deep dive into JVM byte code execution, generational garbage collection, virtual threads (Project Loom), immutable record classes, and modern Collections Streams API.',
    objectives: [
      'Master JVM heap/stack memory layout and garbage collection tuning (ZGC & G1)',
      'Implement SOLID object-oriented design patterns with immutable records and sealed classes',
      'Leverage modern Java 21 virtual threads, parallel streams, and pattern matching'
    ],
    quiz_id: 'quiz_java_01',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_java_02',
    course_id: 'crs_02',
    order: 2,
    title: 'Spring Boot 3 & RESTful Microservices Architecture',
    description: 'Inversion of Control (IoC), Dependency Injection, Spring MVC controllers, custom exceptions, DTO mappers, Bean Validation, and Swagger OpenApi contracts.',
    objectives: [
      'Build layered Spring Boot service layers with MapStruct DTO mappers and Bean Validation',
      'Implement distributed microservices communication with OpenFeign and Spring Cloud Gateway',
      'Design resilient API rate limiting and circuit breakers with Resilience4j'
    ],
    quiz_id: 'quiz_java_02',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_java_03',
    course_id: 'crs_02',
    order: 3,
    title: 'Spring Data JPA, Hibernate ORM & MySQL Ledgers',
    description: 'Entity mapping, relationships, pagination, native JPQL queries, database transaction isolation levels, and Flyway versioned migrations.',
    objectives: [
      'Design normalized MySQL schemas with Flyway database version control',
      'Solve N+1 query performance bottlenecks using entity graphs and fetch joins',
      'Ensure strict ACID transactional compliance for financial ledger balances'
    ],
    quiz_id: 'quiz_java_03',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_java_04',
    course_id: 'crs_02',
    order: 4,
    title: 'Spring Security 6, Stateless JWT & Docker Containers',
    description: 'Stateless authentication filters, password hashing with BCrypt, role-based method security, and containerizing JAR artifacts with Eclipse Temurin.',
    objectives: [
      'Secure Spring Boot endpoints with custom JWT authentication filters and SecurityContextHolder',
      'Enforce granular role-based access control (RBAC) across controller endpoints',
      'Build optimized multi-stage Docker container images with Temurin JRE'
    ],
    quiz_id: 'quiz_java_04',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_java_05',
    course_id: 'crs_02',
    order: 5,
    title: 'Enterprise Banking Capstone & Live Architectural Defense',
    description: 'Full-stack enterprise banking and wallet service with React frontend, Spring Boot backend, Kafka event streaming, and live architectural committee defense.',
    objectives: [
      'Deliver an end-to-end banking microservice with audit trails and idempotency',
      'Implement Kafka event-driven fund transfers with rollback recovery',
      'Defend architectural patterns before the senior technical faculty board'
    ],
    quiz_id: 'quiz_java_05',
    has_career_checklist: true,
    lessons_count: 3,
  },

  // crs_03: Python & Data Science Developer Course
  {
    id: 'mod_py_01',
    course_id: 'crs_03',
    order: 1,
    title: 'Python Mastery, Algorithms & OOP',
    description: 'Python 3.12 syntax, generator pipelines, list comprehensions, decorators, and memory profiling.',
    objectives: ['Master Pythonic programming idioms', 'Design modular object-oriented packages', 'Optimize runtime complexity'],
    quiz_id: 'quiz_py_01',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_py_02',
    course_id: 'crs_03',
    order: 2,
    title: 'Data Wrangling with NumPy, Pandas & Vectorization',
    description: 'Matrix manipulation, multidimensional arrays, data cleansing, aggregations, and performance vectorization.',
    objectives: ['Wrangle messy raw datasets', 'Perform time-series transformations', 'Eliminate slow iterative loops with vectorized broadcasting'],
    quiz_id: 'quiz_py_02',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_py_03',
    course_id: 'crs_03',
    order: 3,
    title: 'Machine Learning Pipelines & Predictive AI',
    description: 'Scikit-Learn, regression, classification, random forests, hyperparameter tuning, and cross-validation.',
    objectives: ['Train supervised machine learning models', 'Evaluate confusion matrices and ROC-AUC curves', 'Deploy inference APIs with FastAPI'],
    quiz_id: 'quiz_py_03',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_py_04',
    course_id: 'crs_03',
    order: 4,
    title: 'Deep Learning & Applied AI Systems',
    description: 'Neural networks, PyTorch fundamentals, computer vision and NLP model fine-tuning with HuggingFace.',
    objectives: ['Build multi-layer perceptrons in PyTorch', 'Fine-tune pre-trained language models', 'Deploy scalable AI inference containers'],
    quiz_id: 'quiz_py_04',
    has_career_checklist: true,
    lessons_count: 3,
  },

  // crs_04: Digital Marketing & Growth Course
  {
    id: 'mod_mkt_01',
    course_id: 'crs_04',
    order: 1,
    title: 'Search Engine Optimization & Organic Growth',
    description: 'Technical SEO, keyword taxonomy, Core Web Vitals, backlink strategies, and search engine crawling algorithms.',
    objectives: ['Conduct comprehensive technical SEO audits', 'Optimize page speed and mobile indexing', 'Build automated keyword monitoring dashboards'],
    quiz_id: 'quiz_mkt_01',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_mkt_02',
    course_id: 'crs_04',
    order: 2,
    title: 'Performance Marketing & Paid Acquisition Channels',
    description: 'Google Search & Display Ads, Meta Ads Manager, ROAS attribution, CAC reduction, and A/B split testing.',
    objectives: ['Launch scalable search and social campaign funnels', 'Optimize cost-per-acquisition (CPA)', 'Perform multivariate landing page experiments'],
    quiz_id: 'quiz_mkt_02',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_mkt_03',
    course_id: 'crs_04',
    order: 3,
    title: 'Content Marketing, Copywriting & Brand Positioning',
    description: 'High-conversion copywriting frameworks (AIDA/PAS), storytelling, content syndication, and organic social viral loops.',
    objectives: ['Draft high-converting ad copy and email newsletters', 'Design viral social campaigns on LinkedIn and Twitter', 'Build automated lead nurture workflows'],
    quiz_id: 'quiz_mkt_03',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_mkt_04',
    course_id: 'crs_04',
    order: 4,
    title: 'Analytics, Multi-Touch Attribution & Growth Strategy',
    description: 'Google Analytics 4 (GA4), Mixpanel event tracking, customer lifetime value (LTV) models, and growth funnel reporting.',
    objectives: ['Configure custom event tracking in GA4', 'Analyze cohort retention and churn rates', 'Present executive growth marketing ROI decks'],
    quiz_id: 'quiz_mkt_04',
    has_career_checklist: true,
    lessons_count: 3,
  },

  // crs_05: Human Resources & Talent Management Course
  {
    id: 'mod_hr_01',
    course_id: 'crs_05',
    order: 1,
    title: 'Talent Acquisition & Technical Recruiting Strategy',
    description: 'Strategic headcount planning, candidate persona modeling, technical sourcing, and competency-based interview design.',
    objectives: ['Structure unbiased behavioral interview scorecards', 'Shorten Time-to-Hire metrics', 'Optimize applicant tracking systems (ATS)'],
    quiz_id: 'quiz_hr_01',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_hr_02',
    course_id: 'crs_05',
    order: 2,
    title: 'Labor Laws, Compliance & Statutory People Ops',
    description: 'Statutory compliance, employee grievance arbitration, performance management OKRs, and executive culture design.',
    objectives: ['Enforce labor code compliance and payroll audits', 'Implement objective quarterly performance reviews', 'Drive employee retention initiatives'],
    quiz_id: 'quiz_hr_02',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_hr_03',
    course_id: 'crs_05',
    order: 3,
    title: 'Employee Engagement, Culture & Retention Programs',
    description: 'Measuring eNPS (Employee Net Promoter Score), internal mobility pathways, compensation benchmarking, and conflict resolution.',
    objectives: ['Design competitive total-rewards compensation bands', 'Implement wellness and psychological safety policies', 'Reduce voluntary employee turnover'],
    quiz_id: 'quiz_hr_03',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_hr_04',
    course_id: 'crs_05',
    order: 4,
    title: 'HR Analytics, Workforce Planning & Leadership Development',
    description: 'Data-driven HR metrics, predictive attrition modeling, leadership succession planning, and executive board reporting.',
    objectives: ['Build real-time HR dashboards using Tableau/PowerBI', 'Calculate cost-per-hire and workforce productivity indices', 'Facilitate executive talent reviews'],
    quiz_id: 'quiz_hr_04',
    has_career_checklist: true,
    lessons_count: 3,
  },

  // crs_06: UI/UX Design & Product Prototyping Course
  {
    id: 'mod_ux_01',
    course_id: 'crs_06',
    order: 1,
    title: 'User Research, Information Architecture & Wireframing',
    description: 'Conducting generative user interviews, persona creation, user journey mapping, card sorting, and low-fidelity wireframing.',
    objectives: ['Execute qualitative user research sessions', 'Define intuitive information architectures and site maps', 'Create clickable wireframe flows in Figma'],
    quiz_id: 'quiz_ux_01',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_ux_02',
    course_id: 'crs_06',
    order: 2,
    title: 'Visual Design Mastery, Typography & Design Systems',
    description: 'Color theory, 8pt grid systems, typographic hierarchy, Figma components, auto-layout, variants, and design token management.',
    objectives: ['Build comprehensive multi-theme design systems', 'Master Figma auto-layout and interactive component variants', 'Export structured design tokens for engineers'],
    quiz_id: 'quiz_ux_02',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_ux_03',
    course_id: 'crs_06',
    order: 3,
    title: 'High-Fidelity Prototyping & Micro-Interactions',
    description: 'Smart animate, interactive components, gestures, transitions, micro-interactions, and responsive breakpoint design.',
    objectives: ['Create realistic interactive product prototypes', 'Design fluid micro-animations that delight users', 'Conduct remote usability tests with recorded metrics'],
    quiz_id: 'quiz_ux_03',
    has_career_checklist: true,
    lessons_count: 3,
  },
  {
    id: 'mod_ux_04',
    course_id: 'crs_06',
    order: 4,
    title: 'Design Handoff, Accessibility (WCAG) & Portfolio Defense',
    description: 'WCAG 2.2 AA accessibility guidelines, contrast ratios, developer handoff specifications, case study storytelling, and portfolio defense.',
    objectives: ['Audit designs for accessibility compliance (contrast, keyboard focus)', 'Deliver pixel-perfect redline specs and asset exports for developers', 'Defend a complete product design case study before hiring managers'],
    quiz_id: 'quiz_ux_04',
    has_career_checklist: true,
    lessons_count: 3,
  }
];

// 3. Define lessons with working daily video lectures for ALL courses
const allLessons = [
  // crs_01 lessons
  {
    id: 'les_01_01',
    module_id: 'mod_01',
    course_id: 'crs_01',
    order: 1,
    title: 'Deep Dive into TypeScript Type System & Generics',
    duration: '45 mins',
    type: 'VIDEO',
    content: 'Comprehensive exploration of conditional types, mapped types, keyof index access, and type inference boundaries in modern TypeScript architectures.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_01_02',
    module_id: 'mod_01',
    course_id: 'crs_01',
    order: 2,
    title: 'Clean Architecture, Inversion of Control & Monorepos',
    duration: '55 mins',
    type: 'PRACTICAL',
    content: 'Building decoupled enterprise domains with repository interfaces, dependency injection tokens, and Nx workspace boundaries.',
  },
  {
    id: 'les_01_03',
    module_id: 'mod_01',
    course_id: 'crs_01',
    order: 3,
    title: 'Architectural Defense Clinic: Defensive Type Narrowing',
    duration: '35 mins',
    type: 'ASSIGNMENT',
    content: 'Live code review defense covering user-defined type guards, branded types, and schema parsing with Zod.',
  },
  {
    id: 'les_02_01',
    module_id: 'mod_02',
    course_id: 'crs_01',
    order: 1,
    title: 'V8 Engine Event Loop Internals & Async Performance',
    duration: '50 mins',
    type: 'VIDEO',
    content: 'Understanding microtask queues, process.nextTick priority, UV threadpool sizing, and avoiding event loop stalls in high-throughput Node.js microservices.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_02_02',
    module_id: 'mod_02',
    course_id: 'crs_01',
    order: 2,
    title: 'Streaming Backpressure & Binary Buffers',
    duration: '60 mins',
    type: 'PRACTICAL',
    content: 'Handling high-volume file transformations with stream.pipeline, custom transform streams, and zero-copy binary buffer pipelines.',
  },
  {
    id: 'les_02_03',
    module_id: 'mod_02',
    course_id: 'crs_01',
    order: 3,
    title: 'Fault-Tolerant Microservices & Graceful Shutdowns',
    duration: '40 mins',
    type: 'VIDEO',
    content: 'Trapping SIGTERM/SIGINT signals, draining active HTTP keep-alive sockets, closing database connection pools cleanly, and preventing dropped in-flight requests.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_03_01',
    module_id: 'mod_03',
    course_id: 'crs_01',
    order: 1,
    title: 'PostgreSQL MVCC Internals, WAL & Transaction Isolation',
    duration: '55 mins',
    type: 'VIDEO',
    content: 'Write-ahead logging (WAL), tuple visibility maps, phantom reads, repeatable read vs serializable isolation levels, and row lock contention.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_03_02',
    module_id: 'mod_03',
    course_id: 'crs_01',
    order: 2,
    title: 'Index Architecture: B-Tree, BRIN, GIN & Partial Indexes',
    duration: '65 mins',
    type: 'PRACTICAL',
    content: 'Designing targeted index strategies, preventing index bloat, diagnosing sequential table scans with EXPLAIN (ANALYZE, BUFFERS), and query planning.',
  },
  {
    id: 'les_04_01',
    module_id: 'mod_04',
    course_id: 'crs_01',
    order: 1,
    title: 'Containerization Best Practices & Multi-Stage Builds',
    duration: '45 mins',
    type: 'VIDEO',
    content: 'Building ultra-compact production images with minimal attack surfaces, layer caching, non-root users, and secret mounts.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_05_01',
    module_id: 'mod_05',
    course_id: 'crs_01',
    order: 1,
    title: 'Final Architectural Defense & Technical Viva Voce',
    duration: '90 mins',
    type: 'ASSIGNMENT',
    content: 'Live defense session before senior engineering mentors evaluating scalability, resilience, testing coverage, and clean software architecture.',
  },

  // crs_02: Java Full-Stack Developer Course lessons
  {
    id: 'les_java_01_01',
    module_id: 'mod_java_01',
    course_id: 'crs_02',
    order: 1,
    title: 'Day 1-15: JVM Architecture, Memory Management & Modern Java 21',
    duration: '50 mins',
    type: 'VIDEO',
    content: 'Deep dive into JVM byte code execution, generational garbage collection, virtual threads (Project Loom), immutable record classes, and modern functional syntax in Java 21.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_java_01_02',
    module_id: 'mod_java_01',
    course_id: 'crs_02',
    order: 2,
    title: 'Day 16-30: Java Generics, Streams API & Concurrent Collections',
    duration: '60 mins',
    type: 'PRACTICAL',
    content: 'Parallel streams, concurrent hash maps, ReentrantLocks, CompletableFuture asynchronous pipelines, and functional interfaces.',
  },
  {
    id: 'les_java_01_03',
    module_id: 'mod_java_01',
    course_id: 'crs_02',
    order: 3,
    title: 'Day 31-35: Multithreading & Concurrency Code Walkthrough',
    duration: '45 mins',
    type: 'VIDEO',
    content: 'Thread-safety, atomic variables, deadlocks avoidance, thread pool executor configurations, and race condition elimination in financial applications.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_java_02_01',
    module_id: 'mod_java_02',
    course_id: 'crs_02',
    order: 1,
    title: 'Day 36-45: Spring Boot 3 REST Controllers & Bean Lifecycle',
    duration: '55 mins',
    type: 'VIDEO',
    content: 'Building decoupled Spring Boot microservices with Spring Web, Lombok, custom exception handlers, and layered architecture (Controller -> Service -> Repository).',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_java_02_02',
    module_id: 'mod_java_02',
    course_id: 'crs_02',
    order: 2,
    title: 'Day 46-55: Microservices Communication & Resilience4j',
    duration: '45 mins',
    type: 'PRACTICAL',
    content: 'OpenFeign declarative clients, circuit breakers, fallback methods, rate limiters, and distributed tracing with Micrometer and Zipkin.',
  },
  {
    id: 'les_java_02_03',
    module_id: 'mod_java_02',
    course_id: 'crs_02',
    order: 3,
    title: 'Day 56-60: OpenApi Swagger Contracts & Postman Automation',
    duration: '40 mins',
    type: 'VIDEO',
    content: 'Generating interactive Swagger 3.0 documentation, API versioning strategies, and automated Postman integration test suites.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_java_03_01',
    module_id: 'mod_java_03',
    course_id: 'crs_02',
    order: 1,
    title: 'Day 61-70: Spring Data JPA & Hibernate Entity Relationships',
    duration: '50 mins',
    type: 'VIDEO',
    content: 'One-to-Many, Many-to-Many relational mappings, lazy fetching strategies, custom JPQL queries, and database indexes in enterprise MySQL.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_java_03_02',
    module_id: 'mod_java_03',
    course_id: 'crs_02',
    order: 2,
    title: 'Day 71-75: Flyway Migrations & Transaction Management (@Transactional)',
    duration: '50 mins',
    type: 'PRACTICAL',
    content: 'Propagation levels, isolation levels, rollback-for exceptions, and zero-downtime database schema evolutions with Flyway.',
  },
  {
    id: 'les_java_04_01',
    module_id: 'mod_java_04',
    course_id: 'crs_02',
    order: 1,
    title: 'Day 76-82: Spring Security 6 Stateless JWT Authentication',
    duration: '60 mins',
    type: 'PRACTICAL',
    content: 'Filter chains, SecurityContextHolder, JWT claims validation, password encoding with BCrypt, and role-based method security annotations (@PreAuthorize).',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_java_04_02',
    module_id: 'mod_java_04',
    course_id: 'crs_02',
    order: 2,
    title: 'Day 83-85: Dockerizing Spring Boot Microservices with JRE Alpine',
    duration: '45 mins',
    type: 'VIDEO',
    content: 'Multi-stage Dockerfile creation, JVM container memory limits (-XX:MaxRAMPercentage), Docker Compose local orchestration, and health probes.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_java_05_01',
    module_id: 'mod_java_05',
    course_id: 'crs_02',
    order: 1,
    title: 'Day 86-90: Enterprise Java Banking Capstone & Live Architectural Defense',
    duration: '90 mins',
    type: 'ASSIGNMENT',
    content: 'Autonomous end-to-end defense of double-entry banking transaction microservice with live mentor review, code audit, and verified certification transcript.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },

  // crs_03: Python & Data Science Developer Course lessons
  {
    id: 'les_py_01_01',
    module_id: 'mod_py_01',
    course_id: 'crs_03',
    order: 1,
    title: 'Day 1-15: Python 3.12 Advanced Data Structures & Decorators',
    duration: '45 mins',
    type: 'VIDEO',
    content: 'Mastering generators, context managers, functools.wraps, memory profiling, and high-performance list/dict comprehensions.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_py_01_02',
    module_id: 'mod_py_01',
    course_id: 'crs_03',
    order: 2,
    title: 'Day 16-30: Object-Oriented Python & Custom Packaging',
    duration: '50 mins',
    type: 'PRACTICAL',
    content: 'Dunder methods, dataclasses, abstract base classes, modular package structures with Poetry, and unit testing with pytest.',
  },
  {
    id: 'les_py_02_01',
    module_id: 'mod_py_02',
    course_id: 'crs_03',
    order: 1,
    title: 'Day 31-45: NumPy Matrix Computing & Vectorized Operations',
    duration: '55 mins',
    type: 'VIDEO',
    content: 'N-dimensional arrays, broadcasting rules, matrix dot products, linear algebra solvers, and high-speed numerical computations.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_py_02_02',
    module_id: 'mod_py_02',
    course_id: 'crs_03',
    order: 2,
    title: 'Day 46-60: Pandas Data Wrangling & Exploratory Data Analysis',
    duration: '60 mins',
    type: 'PRACTICAL',
    content: 'Dataframe indexing, grouping, multi-index pivots, missing value imputation, time-series resampling, and Seaborn data visualisations.',
  },
  {
    id: 'les_py_03_01',
    module_id: 'mod_py_03',
    course_id: 'crs_03',
    order: 1,
    title: 'Day 61-75: Scikit-Learn Supervised Machine Learning Models',
    duration: '60 mins',
    type: 'VIDEO',
    content: 'Linear regression, logistic classification, decision trees, random forests, feature scaling, and ROC-AUC model evaluation.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_py_04_01',
    module_id: 'mod_py_04',
    course_id: 'crs_03',
    order: 1,
    title: 'Day 76-90: PyTorch Neural Networks & FastAPI Model Deployment',
    duration: '75 mins',
    type: 'ASSIGNMENT',
    content: 'Building deep learning classifiers in PyTorch, exporting ONNX weights, and exposing real-time prediction microservices with FastAPI and Docker.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },

  // crs_04: Digital Marketing & Growth Course lessons
  {
    id: 'les_mkt_01_01',
    module_id: 'mod_mkt_01',
    course_id: 'crs_04',
    order: 1,
    title: 'Day 1-15: Modern Search Engine Optimization & Google Search Console',
    duration: '45 mins',
    type: 'VIDEO',
    content: 'Search engine crawling architecture, indexation directives, XML sitemaps, robots.txt, schema markup, and Google Search Console data analysis.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_mkt_01_02',
    module_id: 'mod_mkt_01',
    course_id: 'crs_04',
    order: 2,
    title: 'Day 16-30: Keyword Research, Search Intent & On-Page Architecture',
    duration: '50 mins',
    type: 'PRACTICAL',
    content: 'Conducting high-value search intent analysis, keyword clustering with Ahrefs/Semrush, title tag optimization, and semantic content clusters.',
  },
  {
    id: 'les_mkt_02_01',
    module_id: 'mod_mkt_02',
    course_id: 'crs_04',
    order: 1,
    title: 'Day 31-45: Google Search & Performance Max Paid Ad Campaigns',
    duration: '55 mins',
    type: 'VIDEO',
    content: 'Campaign structures, quality scores, negative keyword lists, ad bidding strategies (Target CPA, Target ROAS), and ad extensions.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_mkt_02_02',
    module_id: 'mod_mkt_02',
    course_id: 'crs_04',
    order: 2,
    title: 'Day 46-60: Meta Ads Manager Funnels & Creative Split Testing',
    duration: '50 mins',
    type: 'PRACTICAL',
    content: 'Audience targeting, lookalike modeling, pixel tracking, dynamic creative ads, and conversion rate optimization (CRO) landing pages.',
  },
  {
    id: 'les_mkt_03_01',
    module_id: 'mod_mkt_03',
    course_id: 'crs_04',
    order: 1,
    title: 'Day 61-75: Viral Copywriting, Brand Storytelling & Content Funnels',
    duration: '45 mins',
    type: 'VIDEO',
    content: 'High-conversion copywriting formulas, persuasive value propositions, email drip automations with ConvertKit, and organic LinkedIn growth loops.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_mkt_04_01',
    module_id: 'mod_mkt_04',
    course_id: 'crs_04',
    order: 1,
    title: 'Day 76-90: Google Analytics 4 (GA4), Multi-Touch Attribution & Capstone Growth Plan',
    duration: '70 mins',
    type: 'ASSIGNMENT',
    content: 'Setting up custom conversion events in GA4, calculating CAC vs LTV ratios, building marketing attribution dashboards, and defending complete 90-day growth plans.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },

  // crs_05: Human Resources & Talent Management Course lessons
  {
    id: 'les_hr_01_01',
    module_id: 'mod_hr_01',
    course_id: 'crs_05',
    order: 1,
    title: 'Day 1-15: Modern Technical Recruiting & Talent Sourcing Strategy',
    duration: '45 mins',
    type: 'VIDEO',
    content: 'Boolean search strings on LinkedIn Recruiter and GitHub, candidate engagement sequences, employer branding, and candidate persona profiles.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_hr_01_02',
    module_id: 'mod_hr_01',
    course_id: 'crs_05',
    order: 2,
    title: 'Day 16-30: Competency-Based Structured Interview Design',
    duration: '50 mins',
    type: 'PRACTICAL',
    content: 'Designing STAR behavioral rubric scorecards, eliminating cognitive hiring bias, and training hiring managers on objective evaluation.',
  },
  {
    id: 'les_hr_02_01',
    module_id: 'mod_hr_02',
    course_id: 'crs_05',
    order: 1,
    title: 'Day 31-45: Statutory Compliance, Labor Laws & Payroll Architecture',
    duration: '55 mins',
    type: 'VIDEO',
    content: 'Employment contracts, statutory deductions (PF, ESI, TDS), POSH workplace compliance guidelines, and termination protocols.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_hr_03_01',
    module_id: 'mod_hr_03',
    course_id: 'crs_05',
    order: 1,
    title: 'Day 46-60: Performance Management OKRs & Compensation Banding',
    duration: '50 mins',
    type: 'PRACTICAL',
    content: 'Setting engineering OKRs, running 360-degree feedback reviews, market salary benchmarking, and retention bonus structures.',
  },
  {
    id: 'les_hr_04_01',
    module_id: 'mod_hr_04',
    course_id: 'crs_05',
    order: 1,
    title: 'Day 61-90: People Analytics, Attrition Forecasting & Strategic HR Capstone',
    duration: '75 mins',
    type: 'ASSIGNMENT',
    content: 'Building workforce analytics dashboards in PowerBI, predicting employee flight risk, and defending an organizational design transformation roadmap.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },

  // crs_06: UI/UX Design & Product Prototyping Course lessons
  {
    id: 'les_ux_01_01',
    module_id: 'mod_ux_01',
    course_id: 'crs_06',
    order: 1,
    title: 'Day 1-15: User Research Methodologies & Persona Mapping',
    duration: '45 mins',
    type: 'VIDEO',
    content: 'Conducting semi-structured user interviews, synthesizing empathy maps, defining user journey flows, and writing problem statements.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_ux_01_02',
    module_id: 'mod_ux_01',
    course_id: 'crs_06',
    order: 2,
    title: 'Day 16-30: Information Architecture, Card Sorting & Low-Fi Wireframing',
    duration: '50 mins',
    type: 'PRACTICAL',
    content: 'Creating hierarchical site maps, user task flows, rapid sketching on paper, and digital wireframing in Figma.',
  },
  {
    id: 'les_ux_02_01',
    module_id: 'mod_ux_02',
    course_id: 'crs_06',
    order: 1,
    title: 'Day 31-45: Figma Masterclass: Auto-Layout & Component Variants',
    duration: '60 mins',
    type: 'VIDEO',
    content: 'Mastering modern Figma auto-layout (wrap, gap, min/max dimensions), nested component properties, boolean toggles, and variant properties.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_ux_02_02',
    module_id: 'mod_ux_02',
    course_id: 'crs_06',
    order: 2,
    title: 'Day 46-60: Enterprise Design Systems & Design Token Taxonomy',
    duration: '55 mins',
    type: 'PRACTICAL',
    content: 'Building color, typography, spacing, and elevation token variables. Supporting light/dark mode theming and multi-brand token alias trees.',
  },
  {
    id: 'les_ux_03_01',
    module_id: 'mod_ux_03',
    course_id: 'crs_06',
    order: 1,
    title: 'Day 61-75: High-Fidelity Smart Animate Prototypes & Micro-Interactions',
    duration: '55 mins',
    type: 'VIDEO',
    content: 'Prototyping dynamic state transitions, mobile swipe gestures, modal overlays, interactive dropdown menus, and smooth micro-animations.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  },
  {
    id: 'les_ux_04_01',
    module_id: 'mod_ux_04',
    course_id: 'crs_06',
    order: 1,
    title: 'Day 76-90: WCAG 2.2 Accessibility Audits & Product Portfolio Defense',
    duration: '80 mins',
    type: 'ASSIGNMENT',
    content: 'Auditing color contrast, screen reader aria attributes, preparing developer handoff inspect specs, and defending a full mobile/web product case study.',
    video_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
  }
];

// 4. Define Quizzes for ALL courses
const allQuizzes = [
  // crs_01 quizzes
  {
    id: 'quiz_01',
    module_id: 'mod_01',
    course_id: 'crs_01',
    title: 'TypeScript Type System & Clean Architecture Assessment',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_01_1',
        text: 'Which TypeScript operator creates a new type by picking keys from an existing type that match a certain condition?',
        options: ['Omit<T, K>', 'Conditional Type with infer', 'Partial<T>', 'Readonly<T>'],
        correct_option_index: 1,
        explanation: 'Conditional types combined with the infer keyword allow pattern matching and extracting nested types dynamically.'
      },
      {
        id: 'q_01_2',
        text: 'In Domain-Driven Design (DDD), where should business domain models and core entities live?',
        options: ['Inside external database controllers', 'In the innermost domain layer with zero external dependencies', 'Inside third-party API adapter clients', 'Inside presentation UI components'],
        correct_option_index: 1,
        explanation: 'Clean Hexagonal architecture strictly mandates that core business domain entities remain completely decoupled from databases and UI frameworks.'
      }
    ]
  },
  {
    id: 'quiz_02',
    module_id: 'mod_02',
    course_id: 'crs_01',
    title: 'Node.js Event Loop & Microservices Assessment',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_02_1',
        text: 'In the Node.js event loop, which phase executes callbacks scheduled by process.nextTick()?',
        options: ['Between each phase of the libuv event loop', 'Only during the Check (setImmediate) phase', 'Only during the Timers phase', 'After all network sockets have closed'],
        correct_option_index: 0,
        explanation: 'process.nextTick queue is processed immediately after the current operation finishes, before the event loop advances to the next phase.'
      }
    ]
  },
  {
    id: 'quiz_03',
    module_id: 'mod_03',
    course_id: 'crs_01',
    title: 'PostgreSQL Relational Storage & Indexing Assessment',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_03_1',
        text: 'What is the primary benefit of a PostgreSQL Partial Index?',
        options: ['It only indexes rows that satisfy a WHERE clause, drastically reducing index size and write overhead', 'It automatically encrypts table columns on disk', 'It permits duplicate primary keys across partitions', 'It forces table queries to run in parallel'],
        correct_option_index: 0,
        explanation: 'Partial indexes only index rows satisfying a specified predicate, conserving disk space and speeding up targeted queries.'
      }
    ]
  },
  {
    id: 'quiz_04',
    module_id: 'mod_04',
    course_id: 'crs_01',
    title: 'Cloud Infrastructure & Docker Telemetry Assessment',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_04_1',
        text: 'Why should production containers never run as the root user (UID 0)?',
        options: ['Non-root users prevent privilege escalation attacks in the event of a container breakout', 'Root containers consume 50% more CPU memory', 'Docker cannot compile multi-stage builds as root', 'Linux kernels automatically terminate root container processes'],
        correct_option_index: 0,
        explanation: 'Running as an unprivileged user limits an attacker access to the host kernel if container breakout vulnerabilities occur.'
      }
    ]
  },
  {
    id: 'quiz_05',
    module_id: 'mod_05',
    course_id: 'crs_01',
    title: 'Capstone Defense & Production Scalability Viva',
    passing_score: 70,
    time_limit_minutes: 20,
    questions: [
      {
        id: 'q_05_1',
        text: 'In distributed SaaS systems, what does Idempotency guarantee?',
        options: ['Multiple identical requests will produce the exact same outcome as a single request without duplicate side-effects', 'Database queries will always execute in less than 5 milliseconds', 'Servers will automatically double their RAM under high traffic', 'All customer passwords are automatically rotated weekly'],
        correct_option_index: 0,
        explanation: 'Idempotency ensures safe network retries (e.g. for payments and balance updates) without duplicate billing or double-writes.'
      }
    ]
  },

  // crs_02: Java Full-Stack Developer Course quizzes
  {
    id: 'quiz_java_01',
    module_id: 'mod_java_01',
    course_id: 'crs_02',
    title: 'Core Java 21, JVM Memory & OOP Assessment Quiz',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_j1_1',
        text: 'What major advantage do Java 21 Virtual Threads (Project Loom) provide over standard OS platform threads?',
        options: ['They are lightweight user-mode threads managed by the JVM, allowing millions of concurrent tasks with near-zero memory footprint', 'They bypass the Java garbage collector entirely', 'They eliminate the need for try-catch exception blocks', 'They run strictly on GPU hardware'],
        correct_option_index: 0,
        explanation: 'Virtual threads allow high-throughput concurrent server workloads without exhausting operating system thread limits.'
      },
      {
        id: 'q_j1_2',
        text: 'What is the key characteristic of Java Record classes introduced in modern Java?',
        options: ['They are transparent, shallowly immutable carrier data classes with automatic constructors, getters, equals, and hashCode', 'They are abstract classes that cannot be inherited', 'They are mutable classes designed exclusively for database connection pooling', 'They can only contain static native methods'],
        correct_option_index: 0,
        explanation: 'Java records provide a concise syntax to declare immutable data carriers with built-in boilerplate implementations.'
      }
    ]
  },
  {
    id: 'quiz_java_02',
    module_id: 'mod_java_02',
    course_id: 'crs_02',
    title: 'Spring Boot 3 & REST Microservices Assessment Quiz',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_j2_1',
        text: 'In Spring Boot, what annotation should be used to handle global controller exceptions uniformly across all endpoints?',
        options: ['@ControllerAdvice (or @RestControllerAdvice)', '@ExceptionHandler only inside main class', '@Configuration', '@ComponentService'],
        correct_option_index: 0,
        explanation: '@RestControllerAdvice allows consolidating exception handling into a single centralized component returning standardized error DTOs.'
      },
      {
        id: 'q_j2_2',
        text: 'What is the purpose of Resilience4j Circuit Breaker in microservice communication?',
        options: ['To prevent cascading failures by tripping open when downstream services fail repeatedly, returning fast fallbacks', 'To encrypt HTTP network headers with RSA keys', 'To compress JSON payloads into gzip format', 'To restart the Spring Boot container if memory exceeds 80%'],
        correct_option_index: 0,
        explanation: 'Circuit breakers stop issuing calls to failing dependencies, protecting thread pools and allowing the remote service time to recover.'
      }
    ]
  },
  {
    id: 'quiz_java_03',
    module_id: 'mod_java_03',
    course_id: 'crs_02',
    title: 'Spring Data JPA, Hibernate & MySQL Ledgers Quiz',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_j3_1',
        text: 'What causes the classic Hibernate "N+1 Select Problem"?',
        options: ['Fetching a collection of entities where each child relationship triggers an individual SQL query instead of a single JOIN fetch', 'Exceeding the maximum allowed tables in a MySQL database', 'Running Flyway migrations without an active internet connection', 'Using composite primary keys in an entity'],
        correct_option_index: 0,
        explanation: 'N+1 occurs when Hibernate executes 1 query for the parent records, followed by N separate queries for each child record.'
      }
    ]
  },
  {
    id: 'quiz_java_04',
    module_id: 'mod_java_04',
    course_id: 'crs_02',
    title: 'Spring Security 6 & Stateless JWT Assessment Quiz',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_j4_1',
        text: 'In Spring Security 6, where should an authenticated user principal be stored during request lifecycle?',
        options: ['SecurityContextHolder.getContext().setAuthentication(...)', 'Inside the static servlet context session storage', 'Directly in the database user table on every request', 'Inside the client local storage cookie header'],
        correct_option_index: 0,
        explanation: 'SecurityContextHolder associates the SecurityContext with the current execution thread (ThreadLocal) for authorization checks.'
      }
    ]
  },
  {
    id: 'quiz_java_05',
    module_id: 'mod_java_05',
    course_id: 'crs_02',
    title: 'Enterprise Java Banking Capstone Defense Quiz',
    passing_score: 70,
    time_limit_minutes: 20,
    questions: [
      {
        id: 'q_j5_1',
        text: 'In enterprise banking double-entry accounting ledgers, what invariant must always hold true?',
        options: ['Total debits must strictly equal total credits across all ledger transaction entries', 'All account balances must be positive numbers', 'Transactions can only occur during banking market hours', 'Users can only transfer funds to verified relatives'],
        correct_option_index: 0,
        explanation: 'Double-entry bookkeeping mandates that every debit has a matching credit, guaranteeing mathematical ledger balance integrity.'
      }
    ]
  },

  // crs_03: Python Data Science Quizzes
  {
    id: 'quiz_py_01',
    module_id: 'mod_py_01',
    course_id: 'crs_03',
    title: 'Python 3.12 Core Algorithms & OOP Quiz',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_p1_1',
        text: 'What is the primary difference between a Python Generator and a List?',
        options: ['Generators yield items lazily on demand without loading the full sequence into memory, whereas lists store all elements in RAM', 'Generators can only store integer numbers', 'Lists cannot be iterated with for-loops', 'Generators execute on C-compiler hardware'],
        correct_option_index: 0,
        explanation: 'Generators evaluate expressions on-the-fly using the yield keyword, enabling processing of massive or infinite data streams with constant memory.'
      }
    ]
  },
  {
    id: 'quiz_py_02',
    module_id: 'mod_py_02',
    course_id: 'crs_03',
    title: 'NumPy & Pandas Data Wrangling Quiz',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_p2_1',
        text: 'Why is vectorized computation in NumPy significantly faster than Python native for-loops?',
        options: ['NumPy arrays are stored in contiguous memory blocks and execute compiled C/Fortran SIMD vector instructions', 'NumPy automatically distributes calculations to remote servers', 'NumPy deletes all null values automatically', 'NumPy uses asynchronous web workers'],
        correct_option_index: 0,
        explanation: 'Vectorized operations execute low-level C loops over contiguous memory blocks, avoiding Python interpreter overhead and type checking.'
      }
    ]
  },
  {
    id: 'quiz_py_03',
    module_id: 'mod_py_03',
    course_id: 'crs_03',
    title: 'Machine Learning Pipelines & Predictive AI Quiz',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_p3_1',
        text: 'What problem does Cross-Validation (e.g. K-Fold) solve during model training?',
        options: ['It assesses model generalizability and prevents overfitting by training on multiple distinct train/test splits', 'It compresses the model file size for mobile deployment', 'It automatically generates clean synthetic training data', 'It translates Python code into Java bytecode'],
        correct_option_index: 0,
        explanation: 'K-fold cross-validation evaluates how well a predictive model generalizes to unseen test sets across K separate folds.'
      }
    ]
  },
  {
    id: 'quiz_py_04',
    module_id: 'mod_py_04',
    course_id: 'crs_03',
    title: 'Deep Learning & Applied AI Systems Defense',
    passing_score: 70,
    time_limit_minutes: 20,
    questions: [
      {
        id: 'q_p4_1',
        text: 'What is the function of backpropagation in training artificial neural networks?',
        options: ['It computes gradients of the loss function with respect to weights using the chain rule to update parameters via gradient descent', 'It sorts training images by file size', 'It converts floating point weights to integer strings', 'It restarts the GPU when temperature exceeds 85C'],
        correct_option_index: 0,
        explanation: 'Backpropagation efficiently calculates partial derivatives of the loss with respect to all network weights, driving optimization.'
      }
    ]
  },

  // crs_04: Digital Marketing Quizzes
  {
    id: 'quiz_mkt_01',
    module_id: 'mod_mkt_01',
    course_id: 'crs_04',
    title: 'Technical SEO & Search Console Assessment Quiz',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_m1_1',
        text: 'What do Google Core Web Vitals measure on a web page?',
        options: ['Real-world user experience metrics including loading speed (LCP), interactivity (INP), and visual stability (CLS)', 'The total number of outgoing social media backlinks', 'The presence of meta keyword tags in HTML headers', 'The bounce rate of paid search ads'],
        correct_option_index: 0,
        explanation: 'Core Web Vitals are Google official page experience signals measuring loading performance, input delay, and layout shifts.'
      }
    ]
  },
  {
    id: 'quiz_mkt_02',
    module_id: 'mod_mkt_02',
    course_id: 'crs_04',
    title: 'Performance Marketing & Paid Ads Optimization Quiz',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_m2_1',
        text: 'What does a Return on Ad Spend (ROAS) of 4.5x indicate?',
        options: ['For every ₹1 spent on advertising, the campaign generated ₹4.50 in gross revenue', 'The campaign ran for 4.5 continuous weeks', 'The cost per click increased by 45%', 'The landing page conversion rate reached 4.5%'],
        correct_option_index: 0,
        explanation: 'ROAS equals Total Revenue divided by Total Ad Spend; a 4.5x ROAS means ₹4.50 revenue for each ₹1 invested in paid media.'
      }
    ]
  },
  {
    id: 'quiz_mkt_03',
    module_id: 'mod_mkt_03',
    course_id: 'crs_04',
    title: 'Content Marketing & High-Converting Copywriting Quiz',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_m3_1',
        text: 'What do the letters stand for in the classic copywriting framework AIDA?',
        options: ['Attention, Interest, Desire, Action', 'Affiliate, Inbound, Direct, Attribution', 'Analytics, Index, Domain, Authority', 'Agile, Iterative, Design, Architecture'],
        correct_option_index: 0,
        explanation: 'AIDA guides reader psychology from capturing Attention to cultivating Interest, building intense Desire, and triggering Action.'
      }
    ]
  },
  {
    id: 'quiz_mkt_04',
    module_id: 'mod_mkt_04',
    course_id: 'crs_04',
    title: 'GA4 Analytics & 90-Day Growth Capstone Defense',
    passing_score: 70,
    time_limit_minutes: 20,
    questions: [
      {
        id: 'q_m4_1',
        text: 'Unlike Universal Analytics which relied on sessions and pageviews, what data model does GA4 use?',
        options: ['An event-driven data model where every interaction is captured as a distinct event with custom parameters', 'A SQL relational table data model', 'A purely cookie-based server session model', 'A mobile-only SDK log model'],
        correct_option_index: 0,
        explanation: 'GA4 unifies web and mobile app measurement under a flexible event-based architecture with event parameters.'
      }
    ]
  },

  // crs_05: HR Management Quizzes
  {
    id: 'quiz_hr_01',
    module_id: 'mod_hr_01',
    course_id: 'crs_05',
    title: 'Technical Talent Acquisition & Sourcing Quiz',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_h1_1',
        text: 'What is the primary objective of using structured interview scorecards with behavioral rubrics?',
        options: ['To standardize evaluation criteria, eliminate interviewer bias, and objectively compare candidate competencies against defined standards', 'To test whether candidates can memorize corporate policies', 'To speed up interviews to under 10 minutes', 'To eliminate the need for technical hiring managers'],
        correct_option_index: 0,
        explanation: 'Structured interviews with defined behavioral rubrics minimize subjective bias and significantly improve hiring quality.'
      }
    ]
  },
  {
    id: 'quiz_hr_02',
    module_id: 'mod_hr_02',
    course_id: 'crs_05',
    title: 'Labor Laws, Compliance & Statutory People Ops Quiz',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_h2_1',
        text: 'What mandatory committee must organizations establish under the POSH Act in India for workplace grievance arbitration?',
        options: ['Internal Complaints Committee (ICC)', 'General Advisory Board', 'Executive Compensation Panel', 'Union Arbitration Council'],
        correct_option_index: 0,
        explanation: 'Under the POSH Act, companies with 10 or more employees must constitute an Internal Complaints Committee presided by a senior woman employee.'
      }
    ]
  },
  {
    id: 'quiz_hr_03',
    module_id: 'mod_hr_03',
    course_id: 'crs_05',
    title: 'Employee Retention & OKR Performance Management Quiz',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_h3_1',
        text: 'What is the formula to calculate the Employee Net Promoter Score (eNPS)?',
        options: ['% Promoters minus % Detractors', '% Promoters plus % Passives', 'Total headcount divided by voluntary exits', 'Average performance score multiplied by 100'],
        correct_option_index: 0,
        explanation: 'eNPS is calculated by subtracting the percentage of Detractors (ratings 0-6) from the percentage of Promoters (ratings 9-10).'
      }
    ]
  },
  {
    id: 'quiz_hr_04',
    module_id: 'mod_hr_04',
    course_id: 'crs_05',
    title: 'People Analytics & Strategic HR Capstone Defense',
    passing_score: 70,
    time_limit_minutes: 20,
    questions: [
      {
        id: 'q_h4_1',
        text: 'How is the standard Time-to-Hire metric defined in people operations?',
        options: ['The total number of days elapsed between the candidate applying (or being sourced) and the candidate accepting the job offer', 'The total duration of the technical interview rounds in hours', 'The notice period duration of the selected candidate', 'The time elapsed between offer acceptance and the candidate first day of work'],
        correct_option_index: 0,
        explanation: 'Time-to-Hire measures recruitment efficiency by tracking the days from initial candidate entry to formal offer acceptance.'
      }
    ]
  },

  // crs_06: UI/UX Design Quizzes
  {
    id: 'quiz_ux_01',
    module_id: 'mod_ux_01',
    course_id: 'crs_06',
    title: 'User Research, Journey Mapping & Wireframing Quiz',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_u1_1',
        text: 'What is the primary purpose of low-fidelity wireframing before diving into visual design?',
        options: ['To quickly map out layout, structure, and user flows without getting distracted by colors, imagery, or visual polish', 'To generate final production code for frontend developers', 'To test database query execution speed', 'To satisfy legal trademark requirements'],
        correct_option_index: 0,
        explanation: 'Low-fi wireframes allow rapid validation of information architecture, content hierarchy, and interaction flows.'
      }
    ]
  },
  {
    id: 'quiz_ux_02',
    module_id: 'mod_ux_02',
    course_id: 'crs_06',
    title: 'Design Systems, Typography & Figma Tokens Quiz',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_u2_1',
        text: 'Why do UI designers adhere to an 8-point spatial grid system in digital product design?',
        options: ['Multiples of 8 scale cleanly across different screen resolutions and pixel densities without creating blurry sub-pixel offsets', 'Figma only supports margins that are divisible by 8', 'The 8pt grid is a mandatory WCAG accessibility requirement', 'It matches the number of bits in a digital byte'],
        correct_option_index: 0,
        explanation: 'An 8-point grid ensures visual rhythm, consistency, and clean scaling across high-density retina and desktop displays.'
      }
    ]
  },
  {
    id: 'quiz_ux_03',
    module_id: 'mod_ux_03',
    course_id: 'crs_06',
    title: 'High-Fidelity Prototyping & Micro-Interactions Quiz',
    passing_score: 70,
    time_limit_minutes: 15,
    questions: [
      {
        id: 'q_u3_1',
        text: 'What does Figma Smart Animate use to interpolate seamless transitions between two frames?',
        options: ['Matching layer names and hierarchy across both frames', 'The timestamp when each frame was created', 'The color palette of the top-level artboard', 'Random transition physics'],
        correct_option_index: 0,
        explanation: 'Smart Animate tracks matching layer names in identical layer hierarchy positions to automatically animate changes in position, size, and opacity.'
      }
    ]
  },
  {
    id: 'quiz_ux_04',
    module_id: 'mod_ux_04',
    course_id: 'crs_06',
    title: 'Accessibility (WCAG 2.2) & Portfolio Defense Quiz',
    passing_score: 70,
    time_limit_minutes: 20,
    questions: [
      {
        id: 'q_u4_1',
        text: 'Under WCAG 2.2 Level AA guidelines, what is the minimum required contrast ratio for standard body text against its background?',
        options: ['4.5:1 for standard text (3:1 for large text 18pt+)', '2.0:1 for all text elements', '10:1 strictly for mobile viewports', 'Contrast ratio is not regulated by WCAG AA'],
        correct_option_index: 0,
        explanation: 'WCAG AA requires at least 4.5:1 contrast for regular text to ensure readability for users with moderate visual impairments.'
      }
    ]
  }
];

// Write merged curriculum into db
db.modules = allModules;
db.lessons = allLessons;
db.quizzes = allQuizzes;

// Ensure student Kiran Shetty (usr_stu_05) has crs_02 with unlocked modules
const kiranStudent = db.students.find(s => s.user_id === 'usr_stu_05' || s.deplorix_id === 'DLX-STU-000005');
if (kiranStudent) {
  kiranStudent.course_id = 'crs_02';
  kiranStudent.unlocked_module_ids = ['mod_java_01', 'mod_java_02', 'mod_java_03', 'mod_java_04'];
  kiranStudent.completed_module_ids = ['mod_java_01', 'mod_java_02'];
  kiranStudent.completed_lesson_ids = ['les_java_01_01', 'les_java_01_02', 'les_java_01_03', 'les_java_02_01', 'les_java_02_02'];
  kiranStudent.course_progress = 45;
  kiranStudent.attendance_percentage = 96;
}

// Ensure Kiran user is ACTIVE and has correct password hash
const kiranUser = db.users.find(u => u.id === 'usr_stu_05' || u.deplorix_id === 'DLX-STU-000005');
if (kiranUser) {
  kiranUser.status = 'ACTIVE';
  kiranUser.password_hash = '73faaa40ac15a31f8a6c7ed8efb335bb3e9402f5a90f31ac5fd30c8f55847f9a1916ec44d9575e21e4a790ef526894fd8ae445ec71eefe5c5a60c99b435bf285';
}

fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
console.log('Successfully synchronized database with all 6 courses, ' + allModules.length + ' modules, ' + allLessons.length + ' lessons, and ' + allQuizzes.length + ' quizzes.');

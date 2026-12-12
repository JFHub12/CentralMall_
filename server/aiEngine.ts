import { GoogleGenAI, ThinkingLevel, Type, type FunctionDeclaration } from '@google/genai';

export interface AISourceCitation {
  title: string;
  url: string;
}

export interface AIChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface LiveMallContextProviders {
  getProducts: () => any[];
  getNotices: () => any[];
  getBuildings: () => Array<{ id: string; name: string; code: string; category: string; lat?: number; lng?: number; description?: string }>;
  getHealthTips: () => any[];
  getOpenRouterConfig?: () => { key: string; isConfigured: boolean; model: string };
}

export interface CachedWebPage {
  path: string;
  url: string;
  title: string;
  text: string;
  fetchedAt: number;
}

const GEMINI_MODEL = 'gemini-4-hydrogen';
const CENTRAL_BASE_URL = 'https://www.central.edu.gh';
const KNOWLEDGE_TTL_MS = 60 * 60 * 1000; // 1 hour cache TTL

// Curated Official 2026/2027 Knowledge Pack directly verified from https://www.central.edu.gh/
const VERIFIED_CENTRAL_EDU_KNOWLEDGE = `
=== OFFICIAL CENTRAL UNIVERSITY GHANA KNOWLEDGE (VERIFIED FROM https://www.central.edu.gh/) ===

1. INSTITUTIONAL IDENTITY & LEADERSHIP:
- Name: Central University (Ghana), chartered, values-driven Christian university accredited by the Ghana Tertiary Education Commission (GTEC).
- History: Originated in 1988 as a pastoral training institute of the International Central Gospel Church (ICGC), grew into Central Bible College, Central Christian College, Central University College (1997), and received a Presidential Charter in 2016.
- Motto / Core Values: "Faith, Integrity, Excellence".
- Founder & Chancellor: Rev. Dr. Mensa Otabil.
- Vice-Chancellor: Professor Samuel Kwasi Dartey-Baah (inducted 22 October 2025 at Trinity Hall, Miotso Campus for a 5-year term from 1 September 2025, succeeding Prof. Bill Buenar Puplampu).
- Main Website: https://www.central.edu.gh/

2. CAMPUSES (3 CAMPUSES ACROSS GHANA):
- Miotso Campus (Main Campus): Near Dawhenya, Tema along the Accra–Aflao Road corridor (~30 minutes east of Accra). Houses main residences, Senate/Administration Enclave, Moot Court, Labs, Library, Sports Complex, and School Clinic. GPS center: 5.7602° N, 0.0534° E.
- Christ Temple Campus (Accra): City campus linked to ICGC heritage and selected programmes (Student Services: Block B 2nd Floor). Phone: +233 (0) 30 231 3185.
- Kumasi Campus (Ashanti Region): Satellite campus serving students in and around Kumasi. Phone: +233 (0) 32 239 6189.

3. SCHOOLS, FACULTIES & OFFICIAL PROGRAMME CATALOGUE (80+ ACCREDITED PROGRAMMES):
- Central Business School (CBS): BSc Administration (Accounting, Human Resource Management, Marketing), BA Human Resource Management with Psychology, BSc Business Administration (Marketing and Entrepreneurship), BSc Banking and Finance, BSc Finance with Economics, BSc Finance and Information Technology, BSc Management Studies; Graduate: MBA (18 months: Accounting, Finance, General Management, HRM, Marketing, Project Management), MSc Accounting, MSc Finance (18 months), MPhil Accounting, Executive Master's in Leadership & Governance, DBA (Financial & Corporate Governance; Digital Business & Marketing Innovation; Strategic Leadership & Organisational Transformation), PhD Finance, PhD HRM & Organisational Leadership, PhD Marketing and Innovation.
- Central Law School (CLS): Bachelor of Laws (LLB), Diploma in Law (2 years — qualifies graduates for Level 200 entry into LLB), Diploma in Paralegal Studies, Pre-Bar Course (transitional preparation toward Law Practice Training Course & Ghana Bar admission; Sept intake). Features a modern Moot Court complex.
- School of Engineering & Technology (SET): BSc Computer Science, BSc Information Technology, BSc Civil Engineering, BSc Environmental Engineering, BSc Information Technology with Economics, BSc Computer Science with Economics.
- School of Architecture & Design (SAD): Bachelor of Architecture, BSc Fashion Design, BSc Graphic Design, BSc Interior Design, BSc Landscape Design, BSc Planning, BSc Real Estate.
- School of Arts & Social Sciences (FASS): BA Communication Studies, BA Environment & Development Studies, BA Family Counseling, BA Social Work, BA Sociology, BA Theology, Bachelor of Divinity, BSc Economics, BSc Economics & Computer Science / IT / Law (combined and 'with' options), BSc Environment & Development, BSc Psychology; MA/MPhil in Communication Studies, Development Policy, Education, Educational Leadership & Administration, Guidance & Counselling, Religious Studies, Sacred Ministry, Theology, Economics; PGD in Education.
- School of Pharmacy: Doctor of Pharmacy (PharmD) & PharmD Top-Up (Note: BPharm is no longer admitting; applicants apply for PharmD).
- School of Nursing & Midwifery: BSc Nursing (Generics, Professionals Afternoon, Top-Up NAC/HAC), MSc Nursing, MPhil Nursing.
- School of Medical Sciences: Bachelor of Public Health, Master of Public Health (MPH), Medical & Health Sciences programmes.
- Centre for Distance & Professional Education (CODE) & ATHE Diplomas: ATHE Level 3 Diplomas (Business, Health & Social Care, Information & Digital Technology, Law, Training & Education — equivalent pathway for Level 100 entry), Level 4–7 Extended Diplomas in Business, IT, Health & Social Care, Law, Strategic Management, and Diploma in Strategic Educational Leadership & Management.
- School of Graduate Studies & Research: Oversees Masters, MPhil, DBA, and PhD research across all schools.
- Daniel Institute: BA Divinity (GH¢ 200 form) & MA Sacred Ministry (GH¢ 250 form) — Tel: 020 807 0809 / 024 949 3296, danielInstitute@centralgospel.com.
- Global Mobility & CU–Gordon College Programme: 2 years at Central University + 2 years at Gordon College; Erasmus+ funded semester mobility with Kastamonu University (Türkiye).

4. 2026/2027 ADMISSIONS, E-VOUCHER & KEY DATES (https://www.central.edu.gh/admissions & /apply):
- 4-Step Application Path: Step 1 Check Eligibility (free online at /admissions) -> Step 2 Buy e-Voucher -> Step 3 Apply Online at /apply (upload results slips, certificates, passport photo; awaiting-results candidates may apply and upload later) -> Step 4 Track Admission Status online.
- How to Buy e-Voucher: Dial *887*9# on mobile phone (or buy online via Apply page), enter "CU" as university name, select form type, approve mobile money prompt (if prompt not received, dial *170# -> My Approvals). Voucher PIN arrives via SMS. Retrieve voucher later by dialing *887*9# and selecting view history.
- Application Form / e-Voucher Fees:
  • Undergraduate / Freshers / Transfers / ATHE Diploma / Diploma in Law / Paralegal / Pre-Bar: GH¢ 200
  • Masters: GH¢ 270
  • Doctoral (PhD Finance / DBA): GH¢ 320
  • Daniel Institute: GH¢ 200 (BA Divinity) – GH¢ 250 (MA Sacred Ministry)
- WASSCE / SSSCE Entry: Credit passes (A1–C6 WASSCE / A–D SSSCE) in 3 Core subjects (English, Core Math, Integrated Science/Social Studies) + 3 relevant Electives (Aggregate 36 or better; higher thresholds apply for Law, Pharmacy, Nursing, Engineering). International applicants (IGCSE, IB, WAEC, NECO, A-Levels) have equivalences verified by the International Programmes Office (IPO).
- 2026/2027 Key Dates:
  • October 2026 Main Intake: Applications opened 2 May 2026 (all levels); Orientation 19–24 October 2026; Freshmen lectures begin 26 October 2026.
  • February 2027 Cohort: Admission ends 19 March 2027; Report 12 February 2027; Orientation 15–20 February 2027; Lectures begin 22 February 2027.
  • Pre-Bar Course: September 2026 cohort. Distance / CODE: Rolling admissions per cohort.

5. FEES, SCHOLARSHIPS & FINANCIAL AID (https://www.central.edu.gh/fees & /scholarships):
- Published 2026/2027 fee schedule PDFs are available on /fees for Undergraduate L100 Fresher, L200, L300, and Graduate programmes (L400 PDF currently headed 2025/26 — confirm with Finance). Programme pages also show per-semester and USD international fees.
- Payment Plans: Flexible semester payment plans are arranged with the Finance Office at registration; bills and payments managed on Student Finance Portal (SFP: http://sfp.central.edu.gh/).
- CUcare Fund: Central University's student emergency and scholarship fund powered by alumni and friends to support students facing financial hardship.
- National Schemes: Recognized chartered institution eligible for Ghana Students Loan Trust Fund (SLTF) and GETFund support, plus merit/need-based ICGC & school awards.

6. STUDENT PORTALS & DIGITAL SYSTEMS (MyCU — https://www.central.edu.gh/mycu):
- Student Portal (SIP): https://student.central.edu.gh/login (course registration, exam results, student records & transcripts)
- VCampus (Learning / LMS): https://vcampus.central.edu.gh (online courses, lecture materials & assignments)
- Student Finance (SFP): http://sfp.central.edu.gh/ (fees, payments & financial statements)
- Examination & Resit Timetable: https://timetable.central.edu.gh/ (sign in with SRP login)
- Academic Affairs Hub: https://academic.central.edu.gh/ (records, graduation, deferment, resits; transcripts ordered via secure.theclearinghub.com; verification: verification@central.edu.gh; academicaffairs@central.edu.gh; 020 364 0058)
- Library Portal: https://library.central.edu.gh/ (9 libraries across 3 campuses, Koha online catalogue & CARLIGH e-journals)
- Counselling & Career Services (CCSD): https://ccsd.central.edu.gh
- Centre for Quality Assurance & Development (CQAD): https://cqad.central.edu.gh/
- Academic Calendar: https://www.central.edu.gh/academic-calendar

7. HOSTELS, CAMPUS LIFE & OFFICIAL CONTACTS (https://www.central.edu.gh/contact & /campus-life):
- On-Campus & Approved Hostels (Miotso): Trinity Hall (Male residence) and Destiny Hall (Female residence), plus approved off-campus hostels around Dawhenya/Prampram.
- Hostel Allocation Committee Contacts (Miotso): Mrs. Emma Bedzo (030 702 0163), Emmanuel Blebo (053 305 5599), Diana Sossou (054 467 6734).
- Admissions Office: +233 (0)30 702 0540, 059 138 6353, 059 315 4023 | Doctoral/Graduate: 024 464 8519, 024 494 9672 | WhatsApp: 055 510 1093 / 023 331 3180 | Email: admissions@central.edu.gh (Mon–Fri 8:00 AM–5:00 PM).
- General Switchboard & PR: +233 (0)30 331 8580 | info@central.edu.gh | pr@central.edu.gh
- Student Services: Miotso Room SC106 Central Plaza (027 375 5039) & Christ Temple Block B 2nd Floor (054 095 4697) | studentservice@central.edu.gh
- International Programmes Office (IPO / CIRP): +233 (0)30 702 0537 / +233 (0)30 331 8581
- Campus Clinic (Miotso Administration Enclave / near Trinity Hall): Open 24/7, Ghana Health Service (GHS) accredited, accepts valid NHIS cards. Emergency clinic hotline: +233 30 393 0000 (national emergency 112).
`;

const CENTRAL_MALL_GUIDE = `
=== CENTRAL MALL WEBSITE GUIDE & CAPABILITIES ===
Central Mall is the all-in-one digital campus ecosystem for Central University Ghana (Miotso & sister campuses):
1. Campus Marketplace (Shop & Sell):
   - Students & verified campus vendors buy and sell Textbooks, Electronics & Gadgets, Fashion & Clothing, Food & Snacks, and Hostel Essentials priced in Ghana Cedis (GH¢).
   - How to Buy: Browse or search listings, filter by category, view seller details & campus pickup location, Add to Cart or contact the seller directly on WhatsApp, and check out with MTN Mobile Money (MoMo), Telecel Cash, or Cash on Pickup.
   - How to Sell: Log in and click "+ Sell Item" in the Shop workspace, enter item title, GH¢ price, category, condition, campus pickup point (e.g., Trinity Hall Porter Desk, Destiny Hall, Senate Building), WhatsApp number, and upload photos from device or paste image URLs.
2. Campus GPS & Turn-by-Turn Navigation ("GPS" tab in top navigation):
   - Full-screen interactive Google Maps experience centered on Miotso Main Campus with Satellite, Roadmap, Terrain, Hybrid map types, live Traffic layer, and Street View.
   - Supports point-to-point navigation (Start -> Destination) across Drive, Motorcycle, Transit, and Walk modes with distance, ETA, and turn-by-turn directions between campus buildings (Senate Building, Library, Trinity Hall, Destiny Hall, School Clinic, CBS, Law & Great Hall, Engineering & Architecture, Food Court, Sports Complex, Main Gate) or off-campus places.
3. Central School Clinic & Telehealth ("Clinic" tab):
   - Accredited under Ghana Health Service (GHS) guidelines, accepting valid NHIS cards.
   - Offers 24/7 Virtual Nurse Triage Chat, Online Video/Voice/In-Person Doctor Appointment Scheduler, and Daily GHS Verified Health Advisories carousel. Emergency hotline: +233 30 393 0000 / 112.
4. CentralAI Workspace ("CentralAI" tab & quick chat assistant):
   - Full-screen AI workspace featuring Chat, Deep Reasoning ("Think" mode), Images Studio, Deep Academic Research, Code & STEM Solver, Library, Explore cards, Voice Dictation, Listen (Text-to-Speech), Saved Chat History, and Text Export.
5. Campus Ticker & Admin Console:
   - Live Miotso weather telemetry, real-time GHS currency exchange rates (USD, EUR, GBP, NGN), official Campus Notices feed, Dark/Light Theme toggle across the entire app, Installable PWA support, and Admin Console for managing products, orders, notices, and clinic appointments.
`;

// Website pages to keep freshly indexed from https://www.central.edu.gh/
const INDEXED_PATHS: Array<{ path: string; label: string }> = [
  { path: '', label: 'Central University Home' },
  { path: '/admissions', label: 'Admissions 2026/2027' },
  { path: '/apply', label: 'Apply Now & Forms' },
  { path: '/fees', label: 'Fees & Fee Schedules 2026/2027' },
  { path: '/scholarships', label: 'Scholarships, CUcare & Financial Aid' },
  { path: '/programmes', label: 'Programmes Catalogue' },
  { path: '/campus-life', label: 'Campus Life & Accommodation' },
  { path: '/academic-calendar', label: 'Academic Calendar 2026/2027' },
  { path: '/about', label: 'About Central University & Leadership' },
  { path: '/contact', label: 'Contacts & Campuses' },
  { path: '/international', label: 'International Students & Exchanges' },
  { path: '/research', label: 'Research & Directorates' },
  { path: '/mycu', label: 'MyCU Student Portals' },
  { path: '/faq', label: 'Admissions & Study FAQ' },
  { path: '/news', label: 'Central University News' },
];

function cleanHtmlToText(html: string): { title: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = (titleMatch?.[1] || 'Central University')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

  const mainMatch = html.match(/<main[\s\S]*?<\/main>/i);
  const body = mainMatch ? mainMatch[0] : html;
  const text = body
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&times;/g, ' ')
    .replace(/&rarr;|&nearr;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return { title, text };
}

export class CentralAIEngine {
  private ai: GoogleGenAI | null = null;
  private webCache = new Map<string, CachedWebPage>();
  private lastSyncAt = 0;
  private isSyncing = false;
  private providers: LiveMallContextProviders;

  constructor(providers: LiveMallContextProviders) {
    this.providers = providers;
    const key = process.env.GEMINI_API_KEY?.trim();
    if (key) {
      this.ai = new GoogleGenAI({
        apiKey: key,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
    }
  }

  public isGeminiConfigured(): boolean {
    return Boolean(this.ai && process.env.GEMINI_API_KEY?.trim());
  }

  public getOpenRouterConfig(): { key: string; isConfigured: boolean; model: string } {
    if (this.providers.getOpenRouterConfig) {
      return this.providers.getOpenRouterConfig();
    }
    const rawKey = process.env.OPENROUTER_API_KEY?.trim() || '';
    const model = process.env.OPENROUTER_MODEL?.trim() || 'openai/gpt-4o-mini';
    return {
      key: rawKey,
      isConfigured: rawKey.length > 5 && !rawKey.includes('YOUR_OPENROUTER_API_KEY') && !rawKey.startsWith('MY_'),
      model,
    };
  }

  public isOpenRouterConfigured(): boolean {
    return this.getOpenRouterConfig().isConfigured;
  }

  public getKnowledgeStatus() {
    const openRouter = this.getOpenRouterConfig();
    return {
      geminiConfigured: this.isGeminiConfigured(),
      openRouterConfigured: openRouter.isConfigured,
      activeEngine: openRouter.isConfigured ? 'openrouter' : this.isGeminiConfigured() ? 'gemini' : 'none',
      model: openRouter.isConfigured ? openRouter.model : GEMINI_MODEL,
      indexedPagesCount: this.webCache.size,
      totalTargetPages: INDEXED_PATHS.length,
      lastSyncAt: this.lastSyncAt ? new Date(this.lastSyncAt).toISOString() : null,
      isSyncing: this.isSyncing,
      sources: Array.from(this.webCache.values()).map((p) => ({
        title: p.title,
        url: p.url,
        chars: p.text.length,
      })),
    };
  }

  public async fetchSinglePage(routePath: string): Promise<CachedWebPage | null> {
    const normalizedPath = routePath === '/' ? '' : routePath.startsWith('/') || routePath === '' ? routePath : `/${routePath}`;
    const url = `${CENTRAL_BASE_URL}${normalizedPath}`;
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CentralAI/2.0)' },
        signal: AbortSignal.timeout(7000),
      });
      if (!res.ok) return null;
      const html = await res.text();
      const { title, text } = cleanHtmlToText(html);
      if (!text || text.length < 40) return null;

      const entry: CachedWebPage = {
        path: normalizedPath || '/',
        url,
        title,
        text: text.slice(0, 9000),
        fetchedAt: Date.now(),
      };
      this.webCache.set(normalizedPath || '/', entry);
      return entry;
    } catch {
      return null;
    }
  }

  public async syncCentralEduKnowledge(force = false): Promise<number> {
    if (this.isSyncing) return this.webCache.size;
    if (!force && this.lastSyncAt && Date.now() - this.lastSyncAt < KNOWLEDGE_TTL_MS && this.webCache.size >= 8) {
      return this.webCache.size;
    }

    this.isSyncing = true;
    try {
      await Promise.all(INDEXED_PATHS.map((item) => this.fetchSinglePage(item.path)));
      this.lastSyncAt = Date.now();
      console.log(`[CentralAI Knowledge] Synced ${this.webCache.size}/${INDEXED_PATHS.length} live pages from ${CENTRAL_BASE_URL}`);
    } catch (err) {
      console.warn('[CentralAI Knowledge] Partial sync notice:', (err as any)?.message);
    } finally {
      this.isSyncing = false;
    }
    return this.webCache.size;
  }

  private ensureFreshSyncInBackground() {
    if (!this.lastSyncAt || Date.now() - this.lastSyncAt > KNOWLEDGE_TTL_MS) {
      void this.syncCentralEduKnowledge(false);
    }
  }

  private buildLiveMallSnapshotText(): string {
    const products = this.providers.getProducts() || [];
    const notices = this.providers.getNotices() || [];
    const buildings = this.providers.getBuildings() || [];

    const productLines = products.slice(0, 35).map(
      (p) =>
        `- [${p.id}] "${p.title}" | GH¢ ${p.price} | Category: ${p.category} | Condition: ${p.condition || 'N/A'} | Seller: ${p.sellerName} (${p.sellerContact || 'N/A'}) | Pickup: ${p.locationOnCampus || 'Miotso Campus'}`
    );

    const noticeLines =
      notices.length > 0
        ? notices.slice(0, 12).map((n) => `- [${n.category || 'Notice'} • ${n.date || ''}] ${n.title}: ${n.summary || n.content || ''}`)
        : ['- No custom campus notices posted right now (check official portal https://www.central.edu.gh/news).'];

    const buildingLines = buildings.map(
      (b) => `- ${b.name} (${b.code}) [${b.category}] GPS: ${b.lat ?? '5.76'}, ${b.lng ?? '0.05'}`
    );

    return `
=== LIVE CENTRAL MALL STORE & CAMPUS DATA (REAL-TIME) ===
Current Marketplace Listings (${products.length} total):
${productLines.join('\n') || '- Currently no items listed.'}

Active Campus Notices (${notices.length} total):
${noticeLines.join('\n')}

Campus GPS Landmarks (${buildings.length} locations):
${buildingLines.join('\n')}
`;
  }

  private selectRelevantWebPages(query: string): CachedWebPage[] {
    const pages = Array.from(this.webCache.values());
    if (pages.length === 0) return [];

    const terms = query
      .toLowerCase()
      .split(/\s+/)
      .map((t) => t.replace(/[^a-z0-9]/g, ''))
      .filter((t) => t.length >= 3);

    const scored = pages.map((page) => {
      const hay = `${page.path} ${page.title} ${page.text}`.toLowerCase();
      let score = 0;
      for (const term of terms) {
        if (page.path.toLowerCase().includes(term)) score += 6;
        if (page.title.toLowerCase().includes(term)) score += 4;
        if (hay.includes(term)) score += 2;
      }
      if (page.path === '/') score += 1;
      return { page, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 3).map((s) => s.page);
  }

  private extractText(response: any): string {
    try {
      const direct = (response?.text || '').trim();
      if (direct) return direct;
    } catch {
      // ignore getter notice
    }
    const parts = response?.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts)) {
      return parts
        .filter((p: any) => typeof p?.text === 'string' && !p?.thought)
        .map((p: any) => p.text)
        .join('\n')
        .trim();
    }
    return '';
  }

  private extractCitations(response: any, matchedPages: CachedWebPage[], userQuery: string): AISourceCitation[] {
    const seen = new Set<string>();
    const sources: AISourceCitation[] = [];

    const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    for (const chunk of chunks) {
      if (chunk?.web?.uri && !seen.has(chunk.web.uri)) {
        seen.add(chunk.web.uri);
        sources.push({
          title: chunk.web.title || chunk.web.uri,
          url: chunk.web.uri,
        });
      }
    }

    const urlMetadata = response?.candidates?.[0]?.urlContextMetadata?.urlMetadata || [];
    for (const meta of urlMetadata) {
      if (meta?.retrievedUrl && !seen.has(meta.retrievedUrl)) {
        seen.add(meta.retrievedUrl);
        sources.push({
          title: meta.retrievedUrl.replace('https://www.', ''),
          url: meta.retrievedUrl,
        });
      }
    }

    // Add matched central.edu.gh official pages when query asks about Central University
    const q = userQuery.toLowerCase().replace(/central\s+mall/g, '');
    const isUniversityQuery =
      q.includes('central university') ||
      q.includes('central.edu.gh') ||
      q.includes('admission') ||
      q.includes('tuition') ||
      q.includes('fee schedule') ||
      q.includes('fees') ||
      q.includes('scholarship') ||
      q.includes('cucare') ||
      q.includes('course') ||
      q.includes('program') ||
      q.includes('faculty') ||
      q.includes('faculties') ||
      q.includes('hostel') ||
      q.includes('trinity hall') ||
      q.includes('destiny hall') ||
      q.includes('student portal') ||
      q.includes('sip') ||
      q.includes('vcampus') ||
      q.includes('timetable') ||
      q.includes('vice-chancellor') ||
      q.includes('vice chancellor') ||
      q.includes('chancellor') ||
      q.includes('voucher') ||
      q.includes('academic calendar');

    if (isUniversityQuery) {
      for (const page of matchedPages.slice(0, 3)) {
        if (!seen.has(page.url)) {
          seen.add(page.url);
          sources.push({ title: page.title.split('|')[0].trim(), url: page.url });
        }
      }
    }

    return sources.slice(0, 5);
  }

  private getToolDeclarations(): FunctionDeclaration[] {
    return [
      {
        name: 'search_central_mall_products',
        description:
          'Search live products listed on the Central Mall marketplace by keyword, category, or max price in Ghana Cedis (GH¢). Use whenever a user asks what is available to buy, prices, sellers, phones/laptops/textbooks/clothing/food on Central Mall.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            query: {
              type: Type.STRING,
              description: 'Search keyword such as laptop, jollof, hoodie, calculator, law, textbook, etc.',
            },
            category: {
              type: Type.STRING,
              description: 'Optional category name (Textbooks & Books, Electronics & Gadgets, Fashion & Clothing, Food & Snacks, Hostel Essentials).',
            },
            maxPrice: {
              type: Type.NUMBER,
              description: 'Optional maximum price in GH¢.',
            },
          },
        },
      },
      {
        name: 'get_campus_buildings_and_notices',
        description:
          'Query live Campus GPS buildings/landmarks and live Campus Notices on Central Mall (Miotso campus).',
        parameters: {
          type: Type.OBJECT,
          properties: {
            query: {
              type: Type.STRING,
              description: 'Optional filter keyword for building or notice.',
            },
          },
        },
      },
      {
        name: 'lookup_central_edu_page',
        description:
          'Fetch or search a live page from https://www.central.edu.gh/ (e.g., /admissions, /apply, /fees, /scholarships, /programmes, /campus-life, /academic-calendar, /about, /contact, /international, /research, /mycu, /news, /faq).',
        parameters: {
          type: Type.OBJECT,
          properties: {
            path: {
              type: Type.STRING,
              description: 'Relative path on central.edu.gh such as /admissions or /fees or /programmes.',
            },
            keyword: {
              type: Type.STRING,
              description: 'Keyword to search across all indexed central.edu.gh pages.',
            },
          },
        },
      },
    ];
  }

  private async executeLocalTool(name: string, args: Record<string, any>): Promise<Record<string, any>> {
    if (name === 'search_central_mall_products') {
      const q = String(args?.query || '').toLowerCase().trim();
      const cat = String(args?.category || '').toLowerCase().trim();
      const maxPrice = typeof args?.maxPrice === 'number' ? args.maxPrice : Infinity;

      const products = this.providers.getProducts() || [];
      const matches = products.filter((p) => {
        const matchesQ =
          !q ||
          String(p.title || '').toLowerCase().includes(q) ||
          String(p.description || '').toLowerCase().includes(q) ||
          String(p.category || '').toLowerCase().includes(q) ||
          String(p.sellerName || '').toLowerCase().includes(q);
        const matchesCat = !cat || String(p.category || '').toLowerCase().includes(cat);
        const matchesPrice = Number(p.price || 0) <= maxPrice;
        return matchesQ && matchesCat && matchesPrice;
      });

      return {
        totalCatalogCount: products.length,
        matchedCount: matches.length,
        products: matches.slice(0, 15).map((p) => ({
          id: p.id,
          title: p.title,
          priceGHS: p.price,
          category: p.category,
          condition: p.condition,
          description: p.description,
          sellerName: p.sellerName,
          sellerRole: p.sellerRole,
          sellerContact: p.sellerContact,
          locationOnCampus: p.locationOnCampus,
        })),
      };
    }

    if (name === 'get_campus_buildings_and_notices') {
      const q = String(args?.query || '').toLowerCase().trim();
      const buildings = (this.providers.getBuildings() || []).filter(
        (b) =>
          !q ||
          b.name.toLowerCase().includes(q) ||
          b.code.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q)
      );
      const notices = (this.providers.getNotices() || []).filter(
        (n) =>
          !q ||
          String(n.title || '').toLowerCase().includes(q) ||
          String(n.summary || '').toLowerCase().includes(q) ||
          String(n.content || '').toLowerCase().includes(q)
      );
      return {
        buildings,
        notices: notices.slice(0, 10),
        healthTipsCount: (this.providers.getHealthTips() || []).length,
      };
    }

    if (name === 'lookup_central_edu_page') {
      const requestedPath = args?.path ? String(args.path).trim() : '';
      const keyword = args?.keyword ? String(args.keyword).toLowerCase().trim() : '';

      if (requestedPath) {
        const cached = this.webCache.get(requestedPath) || (await this.fetchSinglePage(requestedPath));
        if (cached) {
          return {
            url: cached.url,
            title: cached.title,
            content: cached.text,
          };
        }
      }

      const matches = this.selectRelevantWebPages(keyword || requestedPath || 'central university');
      return {
        pages: matches.map((m) => ({
          url: m.url,
          title: m.title,
          excerpt: m.text.slice(0, 3500),
        })),
      };
    }

    return { error: `Unknown tool: ${name}` };
  }

  private getOpenAIToolsSchema() {
    return [
      {
        type: 'function',
        function: {
          name: 'search_central_mall_products',
          description:
            'Search live products listed on the Central Mall marketplace by keyword, category, or max price in Ghana Cedis (GH¢).',
          parameters: {
            type: 'object',
            properties: {
              query: { type: 'string', description: 'Search keyword (laptop, jollof, hoodie, calculator, law, textbook, etc.).' },
              category: { type: 'string', description: 'Optional category name.' },
              maxPrice: { type: 'number', description: 'Optional max price in GH¢.' },
            },
          },
        },
      },
      {
        type: 'function',
        function: {
          name: 'get_campus_buildings_and_notices',
          description: 'Query live Campus GPS buildings/landmarks and live Campus Notices on Central Mall.',
          parameters: {
            type: 'object',
            properties: {
              query: { type: 'string', description: 'Optional filter keyword for building or notice.' },
            },
          },
        },
      },
      {
        type: 'function',
        function: {
          name: 'lookup_central_edu_page',
          description: 'Fetch or search a live page from https://www.central.edu.gh/.',
          parameters: {
            type: 'object',
            properties: {
              path: { type: 'string', description: 'Relative path such as /admissions, /fees, /programmes, /scholarships, /contact.' },
              keyword: { type: 'string', description: 'Keyword to search across central.edu.gh.' },
            },
          },
        },
      },
    ];
  }

  private async runOpenRouterWithTools(params: {
    systemInstruction: string;
    messages: Array<{ role: 'user' | 'assistant'; content: string }>;
    enableTools: boolean;
    maxTokens: number;
  }): Promise<{ text: string; modelUsed: string }> {
    const { key, model } = this.getOpenRouterConfig();
    if (!key) {
      throw new Error('OPENROUTER_API_KEY is not configured.');
    }

    const siteUrl = process.env.OPENROUTER_SITE_URL || process.env.APP_URL || 'https://www.central.edu.gh';
    const siteName = process.env.OPENROUTER_SITE_NAME || 'Central Mall & Central University AI';
    const conversation: any[] = [
      { role: 'system', content: params.systemInstruction },
      ...params.messages.map((m) => ({ role: m.role, content: m.content })),
    ];

    const callApi = async (includeTools: boolean) => {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
          'HTTP-Referer': siteUrl,
          'X-Title': siteName,
        },
        body: JSON.stringify({
          model,
          messages: conversation,
          max_tokens: params.maxTokens,
          ...(includeTools ? { tools: this.getOpenAIToolsSchema(), tool_choice: 'auto' } : {}),
        }),
        signal: AbortSignal.timeout(25000),
      });

      const json: any = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err: any = new Error(json?.error?.message || `OpenRouter HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      return json;
    };

    let data = await callApi(params.enableTools);
    let msg = data?.choices?.[0]?.message;
    let rounds = 0;

    while (Array.isArray(msg?.tool_calls) && msg.tool_calls.length > 0 && rounds < 2) {
      rounds++;
      conversation.push(msg);

      for (const tc of msg.tool_calls) {
        const fnName = tc?.function?.name;
        let parsedArgs: Record<string, any> = {};
        try {
          parsedArgs = tc?.function?.arguments ? JSON.parse(tc.function.arguments) : {};
        } catch {
          parsedArgs = {};
        }
        const toolResult = await this.executeLocalTool(fnName, parsedArgs);
        conversation.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(toolResult),
        });
      }

      data = await callApi(rounds < 2 && params.enableTools);
      msg = data?.choices?.[0]?.message;
    }

    const content = typeof msg?.content === 'string' ? msg.content.trim() : '';
    if (!content) {
      throw new Error('OpenRouter returned an empty response.');
    }

    return {
      text: content,
      modelUsed: data?.model || model,
    };
  }

  public async chat(params: {
    messages: AIChatTurn[];
    thinkMode?: boolean;
    mode?: 'general' | 'clinic';
    userName?: string;
    userRole?: string;
  }): Promise<{ reply: string; sources: AISourceCitation[]; modelUsed: string }> {
    const hasOpenRouter = this.isOpenRouterConfigured();
    const hasGemini = this.isGeminiConfigured();

    if (!hasOpenRouter && !hasGemini) {
      throw new Error('AI service key is not configured on the server.');
    }

    this.ensureFreshSyncInBackground();

    const lastUserMessage =
      [...params.messages].reverse().find((m) => m.role === 'user')?.content || 'Hello';
    const relevantPages = this.selectRelevantWebPages(lastUserMessage);
    const liveWebSnippets = relevantPages
      .map((p) => `[SOURCE ${p.url} — ${p.title}]\n${p.text.slice(0, 2600)}`)
      .join('\n\n');

    const mallSnapshot = this.buildLiveMallSnapshotText();

    const baseInstruction =
      params.mode === 'clinic'
        ? `You are the Virtual Triage & Wellness Assistant for Central University School Clinic (Miotso Campus, Ghana), operating strictly under Ghana Health Service (GHS - https://ghs.gov.gh/) clinical guidelines and NHIS standards.
- Provide compassionate, clinically accurate triage guidance tailored for Central University students in Miotso.
- Mention NHIS card acceptance, RDT testing for suspected malaria, ORS + zinc for dehydration/diarrhea, and urgent escalation (+233 30 393 0000 or 112) for red-flag emergencies.
- Also answer general Central University campus & Central Mall clinic scheduling questions accurately using the verified knowledge below.

Campus Clinic Health Tips Active on Central Mall:
${(this.providers.getHealthTips() || [])
  .map((t) => `- ${t.title} (${t.category}): ${t.summary}`)
  .join('\n')}

${VERIFIED_CENTRAL_EDU_KNOWLEDGE}`
        : `You are CentralAI, the official intelligent assistant for both **Central Mall** (Central University's digital marketplace, GPS navigation, clinic, and student hub) and **Central University Ghana** (https://www.central.edu.gh/), while also capable of answering ANY general academic, STEM, coding, business, legal, or everyday question accurately.

${params.userName ? `Current signed-in user: ${params.userName}${params.userRole ? ` (${params.userRole})` : ''}.\n` : ''}
CRITICAL ACCURACY RULES:
1. When asked about Central Mall (marketplace items, exact prices in GH¢, sellers, how to buy/sell, Campus GPS directions, Clinic, notices), ALWAYS rely on the LIVE CENTRAL MALL DATA and call \`search_central_mall_products\` or \`get_campus_buildings_and_notices\` to verify exact current items and figures. Never invent fake products or prices.
2. When asked about Central University Ghana (https://www.central.edu.gh/) — admissions, e-voucher (*887*9#), 2026/2027 dates, fees, scholarships/CUcare, 80+ programmes, 9/10 schools, hostels, SIP/VCampus/SFP portals, leadership (Vice-Chancellor Prof. Samuel Kwasi Dartey-Baah, Chancellor Rev. Dr. Mensa Otabil), or contacts — use the verified 2026/2027 Central University knowledge and live website snippets below, or use \`lookup_central_edu_page\` when deeper current details are needed.
3. For general questions (coding, math, science, writing, research, everyday help), give clear, authoritative, practical, well-formatted answers with clean markdown headings and bullet points.
4. Keep answers direct, accurate, well-structured, and helpful. Include relevant https://www.central.edu.gh/... URLs naturally when helpful.

${CENTRAL_MALL_GUIDE}

${mallSnapshot}

${VERIFIED_CENTRAL_EDU_KNOWLEDGE}

${liveWebSnippets ? `=== LIVE CACHED SNIPPETS FROM https://www.central.edu.gh/ ===\n${liveWebSnippets}` : ''}`;

    let lastError: any = null;

    if (hasOpenRouter) {
      try {
        const orRes = await this.runOpenRouterWithTools({
          systemInstruction: baseInstruction,
          messages: params.messages.slice(-12),
          enableTools: params.mode !== 'clinic',
          maxTokens: params.thinkMode ? 2200 : 1400,
        });
        const sources = this.extractCitations(null, relevantPages, lastUserMessage);
        return {
          reply: orRes.text,
          sources,
          modelUsed: orRes.modelUsed,
        };
      } catch (err: any) {
        lastError = err;
        console.warn('[CentralAI] OpenRouter chat error, trying secondary provider if available:', err?.message);
      }
    }

    if (hasGemini && this.ai) {
      const contents: any[] = params.messages.slice(-12).map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

      const functionDeclarations = this.getToolDeclarations();
      const thinkingLevel = params.thinkMode ? ThinkingLevel.HIGH : ThinkingLevel.LOW;

      const hasExplicitUrl = /https?:\/\/[^\s]+/i.test(lastUserMessage);
      const tools: any[] =
        params.mode === 'clinic'
          ? []
          : hasExplicitUrl
            ? [{ functionDeclarations }, { urlContext: {} }]
            : [{ functionDeclarations }];

      let response: any = await this.ai.models.generateContent({
        model: GEMINI_MODEL,
        contents,
        config: {
          systemInstruction: baseInstruction,
          thinkingConfig: { thinkingLevel },
          ...(tools.length > 0
            ? {
                tools,
                ...(hasExplicitUrl ? { toolConfig: { includeServerSideToolInvocations: true } } : {}),
              }
            : {}),
        },
      });

      let turns = 0;
      while (response?.functionCalls && response.functionCalls.length > 0 && turns < 2) {
        turns++;
        const modelContent = response?.candidates?.[0]?.content;
        if (modelContent) {
          contents.push(modelContent);
        }

        const functionResponses = [];
        for (const call of response.functionCalls) {
          const result = await this.executeLocalTool(call.name, (call.args || {}) as Record<string, any>);
          functionResponses.push({
            functionResponse: {
              name: call.name,
              response: { result },
            },
          });
        }

        contents.push({
          role: 'user',
          parts: functionResponses,
        });

        const isFinalSynthesisTurn = turns === 2;
        response = await this.ai.models.generateContent({
          model: GEMINI_MODEL,
          contents,
          config: {
            systemInstruction: baseInstruction,
            thinkingConfig: { thinkingLevel },
            ...(!isFinalSynthesisTurn && tools.length > 0
              ? {
                  tools,
                  ...(hasExplicitUrl ? { toolConfig: { includeServerSideToolInvocations: true } } : {}),
                }
              : {}),
          },
        });
      }

      const replyText = this.extractText(response);
      if (!replyText) {
        throw new Error('CentralAI received an empty response from the model.');
      }

      const sources = this.extractCitations(response, relevantPages, lastUserMessage);
      return {
        reply: replyText,
        sources,
        modelUsed: GEMINI_MODEL,
      };
    }

    throw lastError || new Error('CentralAI could not complete this request.');
  }

  public async research(params: {
    topic: string;
    focus?: string;
  }): Promise<{ research: string; sources: AISourceCitation[]; modelUsed: string }> {
    const hasOpenRouter = this.isOpenRouterConfigured();
    const hasGemini = this.isGeminiConfigured();

    if (!hasOpenRouter && !hasGemini) {
      throw new Error('AI service key is not configured on the server.');
    }

    this.ensureFreshSyncInBackground();
    const relevantPages = this.selectRelevantWebPages(params.topic);
    const liveWebSnippets = relevantPages
      .map((p) => `[SOURCE ${p.url} — ${p.title}]\n${p.text.slice(0, 2600)}`)
      .join('\n\n');

    const mallSnapshot = this.buildLiveMallSnapshotText();

    const systemInstruction = `You are CentralAI Senior Research Fellow for Central University Ghana (Miotso Main Campus - https://www.central.edu.gh/) and Central Mall.
Produce rigorous, well-structured, accurate deep research analysis tailored precisely to the user's topic and requested focus (${params.focus || 'academic'}).
If the topic involves Central University or Central Mall, verify exact facts against the official Central University 2026/2027 data, live Central Mall data, and synced central.edu.gh pages below.
Structure scholarly reports clearly with:
1. Executive Abstract & Core Thesis
2. Context & Background (connecting to Ghana / West Africa or Central University where relevant)
3. In-Depth Analysis & Key Findings
4. Practical Applications / Recommendations
5. Limitations & Conclusion / References

${CENTRAL_MALL_GUIDE}
${mallSnapshot}
${VERIFIED_CENTRAL_EDU_KNOWLEDGE}
${liveWebSnippets ? `\nLive central.edu.gh Context:\n${liveWebSnippets}` : ''}`;

    let lastError: any = null;

    if (hasOpenRouter) {
      try {
        const orRes = await this.runOpenRouterWithTools({
          systemInstruction,
          messages: [
            {
              role: 'user',
              content: `Conduct an in-depth, well-cited ${params.focus || 'academic'} research report on: "${params.topic}"`,
            },
          ],
          enableTools: true,
          maxTokens: 2500,
        });
        const sources = this.extractCitations(null, relevantPages, params.topic);
        return {
          research: orRes.text,
          sources,
          modelUsed: orRes.modelUsed,
        };
      } catch (err: any) {
        lastError = err;
        console.warn('[CentralAI] OpenRouter research error, trying secondary provider if available:', err?.message);
      }
    }

    if (hasGemini && this.ai) {
      const hasExplicitUrl = /https?:\/\/[^\s]+/i.test(params.topic);
      const response: any = await this.ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Conduct an in-depth, well-cited ${params.focus || 'academic'} research report on: "${params.topic}"`,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
          ...(hasExplicitUrl ? { tools: [{ urlContext: {} }] } : {}),
        },
      });

      const researchText = this.extractText(response);
      if (!researchText) {
        throw new Error('Deep Research received an empty response from the model.');
      }

      const sources = this.extractCitations(response, relevantPages, params.topic);
      return {
        research: researchText,
        sources,
        modelUsed: GEMINI_MODEL,
      };
    }

    throw lastError || new Error('Deep Research could not complete this request.');
  }
}

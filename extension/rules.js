(function (root) {
  'use strict';

  var OFFICIAL_SITE_REGISTRY = [
    {
      id: 'lakeside',
      organization: 'Lakeside Design Studio',
      category: 'Internship',
      officialHost: 'careers.lakesidedesign.example',
      officialUrl: 'https://careers.lakesidedesign.example/apply',
      careersUrl: 'https://careers.lakesidedesign.example/apply',
      phones: ['+256 39 200 1104'],
      emails: ['careers@lakesidedesign.example'],
      keywords: ['lakeside', 'lakesidedesign'],
      notes: 'Official student internship portal. Applications are free (UGX 0); no agent fee.',
    },
    {
      id: 'summit',
      organization: 'Summit Learning Works',
      category: 'Internship',
      officialHost: 'careers.summitlearning.example',
      officialUrl: 'https://careers.summitlearning.example/apply',
      careersUrl: 'https://careers.summitlearning.example/apply',
      phones: ['+256 39 200 1208'],
      emails: ['talent@summitlearning.example'],
      keywords: ['summit', 'summitlearning'],
      notes: 'Verified Kampala employer portal. Always requires HTTPS on summitlearning.example.',
    },
    {
      id: 'nilecloud',
      organization: 'Nile Cloud Systems',
      category: 'Internship',
      officialHost: 'jobs.nilecloud.example',
      officialUrl: 'https://jobs.nilecloud.example/interns',
      careersUrl: 'https://jobs.nilecloud.example/interns',
      phones: ['+256 39 200 1312'],
      emails: ['interns@nilecloud.example'],
      keywords: ['nilecloud', 'nile-cloud'],
      notes: 'Official IT support trainee application page.',
    },
    {
      id: 'giit',
      organization: 'GiiT Student Class Portal',
      category: 'University',
      officialHost: 'portal.giit-kampala.example',
      officialUrl: 'https://portal.giit-kampala.example/submit',
      phones: ['+256 39 200 1400'],
      emails: ['helpdesk@giit-kampala.example'],
      keywords: ['giit', 'giit-kampala', 'giit-portal'],
      notes: 'Official GiiT coursework upload portal. Never asks for Mobile Money PINs.',
    },
    {
      id: 'makerere',
      organization: 'Makerere University',
      category: 'University',
      officialHost: 'myportal.mak.ac.ug',
      officialUrl: 'https://myportal.mak.ac.ug',
      careersUrl: 'https://www.mak.ac.ug',
      phones: ['+256 414 532 479', '+256 414 542 803'],
      emails: ['info@mak.ac.ug', 'ar@mak.ac.ug'],
      keywords: ['makerere', 'mak-ac-ug', 'mak.ac', 'myportal-mak'],
      notes: 'Official Ugandan university domains end in .ac.ug (not .top, .xyz, or free site builders).',
    },
    {
      id: 'kyambogo',
      organization: 'Kyambogo University',
      category: 'University',
      officialHost: 'myportal.kyu.ac.ug',
      officialUrl: 'https://myportal.kyu.ac.ug',
      careersUrl: 'https://kyu.ac.ug',
      phones: ['+256 414 286 237', '+256 414 285 037'],
      emails: ['pro@kyu.ac.ug', 'ar@kyu.ac.ug'],
      keywords: ['kyambogo', 'kyu-ac-ug', 'kyu.ac'],
      notes: 'Official Kyambogo academic portal ends in kyu.ac.ug.',
    },
    {
      id: 'mtn',
      organization: 'MTN Uganda & MoMo',
      category: 'Mobile Money',
      officialHost: 'www.mtn.co.ug',
      officialUrl: 'https://www.mtn.co.ug',
      careersUrl: 'https://www.mtn.co.ug/careers/',
      phones: ['100', '+256 312 212 333'],
      emails: ['customercare.ug@mtn.com'],
      keywords: ['mtn', 'momo', 'mtn-momo', 'mtnug'],
      notes: 'MTN Uganda uses mtn.co.ug for official announcements and careers, and never asks for your PIN via third-party links.',
    },
    {
      id: 'airtel',
      organization: 'Airtel Uganda & Airtel Money',
      category: 'Mobile Money',
      officialHost: 'www.airtel.co.ug',
      officialUrl: 'https://www.airtel.co.ug',
      careersUrl: 'https://www.airtel.co.ug/careers',
      phones: ['100', '+256 752 600 222'],
      emails: ['customerservice@ug.airtel.com'],
      keywords: ['airtel', 'airtelmoney', 'airtel-ug'],
      notes: 'Official Airtel Uganda domain is airtel.co.ug. Vacancies and promos never require agent fees or PIN entry.',
    },
    {
      id: 'stanbic',
      organization: 'Stanbic Bank Uganda',
      category: 'Banking',
      officialHost: 'www.stanbicbank.co.ug',
      officialUrl: 'https://www.stanbicbank.co.ug',
      careersUrl: 'https://www.stanbicbank.co.ug/uganda/personal/about-us/careers',
      phones: ['0800 250 250', '+256 312 224 111'],
      emails: ['cccuganda@stanbic.com'],
      keywords: ['stanbic', 'stanbicbank', 'stanbic-ug'],
      notes: 'Official Stanbic Bank Uganda website is stanbicbank.co.ug. Recruitment never charges processing or shortlist fees.',
    },
    {
      id: 'centenary',
      organization: 'Centenary Bank Uganda',
      category: 'Banking',
      officialHost: 'www.centenarybank.co.ug',
      officialUrl: 'https://www.centenarybank.co.ug',
      careersUrl: 'https://www.centenarybank.co.ug/careers',
      phones: ['0800 200 555', '+256 417 202 000'],
      emails: ['info@centenarybank.co.ug'],
      keywords: ['centenary', 'centenarybank', 'cente'],
      notes: 'Official Centenary Bank Uganda domain is centenarybank.co.ug.',
    },
    {
      id: 'jumia',
      organization: 'Jumia Uganda',
      category: 'E-Commerce',
      officialHost: 'www.jumia.ug',
      officialUrl: 'https://www.jumia.ug',
      careersUrl: 'https://group.jumia.com/careers',
      phones: ['+256 313 300 500'],
      emails: ['service@jumia.ug'],
      keywords: ['jumia', 'jumiaug'],
      notes: 'Official Jumia Uganda marketplace uses jumia.ug.',
    },
    {
      id: 'safeboda',
      organization: 'SafeBoda',
      category: 'E-Commerce',
      officialHost: 'www.safeboda.com',
      officialUrl: 'https://www.safeboda.com',
      careersUrl: 'https://www.safeboda.com/careers',
      phones: ['0800 300 123'],
      emails: ['support@safeboda.com'],
      keywords: ['safeboda', 'safe-boda'],
      notes: 'Official SafeBoda website uses safeboda.com.',
    },
    {
      id: 'ura',
      organization: 'Uganda Revenue Authority (URA)',
      category: 'Government',
      officialHost: 'ura.go.ug',
      officialUrl: 'https://ura.go.ug',
      careersUrl: 'https://ura.go.ug/en/about-us/careers',
      phones: ['0800 117 000', '+256 417 444 602'],
      emails: ['services@ura.go.ug'],
      keywords: ['ura-go', 'ura-ug', 'ura-tax', 'ura-refund', 'ura-job', 'ura-recruit'],
      notes: 'Official government tax and job services always end strictly in .go.ug.',
    },
    {
      id: 'nira',
      organization: 'NIRA Uganda National ID',
      category: 'Government',
      officialHost: 'www.nira.go.ug',
      officialUrl: 'https://www.nira.go.ug',
      careersUrl: 'https://www.nira.go.ug',
      phones: ['0800 211 700', '+256 312 119 600'],
      emails: ['info@nira.go.ug'],
      keywords: ['nira', 'national-id-ug'],
      notes: 'Official NIRA portal ends strictly in .go.ug.',
    },
    {
      id: 'google',
      organization: 'Google Accounts',
      category: 'Developer & Email',
      officialHost: 'accounts.google.com',
      officialUrl: 'https://accounts.google.com',
      careersUrl: 'https://www.google.com/about/careers/applications/',
      phones: [],
      emails: ['press@google.com'],
      keywords: ['google', 'g00gle', 'goog1e', 'gmail'],
      notes: 'Official Google sign-in always ends in google.com with zero substituted zeros or hyphens.',
    },
    {
      id: 'github',
      organization: 'GitHub',
      category: 'Developer & Email',
      officialHost: 'github.com',
      officialUrl: 'https://github.com',
      careersUrl: 'https://github.com/about/careers',
      phones: [],
      emails: ['support@github.com'],
      keywords: ['github', 'g1thub', 'git-hub'],
      notes: 'Official GitHub links point directly to github.com.',
    },
  ];

  var SUSPICIOUS_TLDS = {
    tk: true,
    ml: true,
    ga: true,
    cf: true,
    gq: true,
    xyz: true,
    top: true,
    click: true,
    buzz: true,
    icu: true,
    work: true,
    rest: true,
  };

  var FREE_HOSTING_MARKERS = [
    'freehost.example',
    '000webhost',
    'weebly.com',
    'blogspot.com',
    'wixsite.com',
    'wordpress.com',
    'netlify.app',
    'vercel.app',
    'pages.dev',
    'onrender.com',
    'github.io',
    'sites.google.com',
    'docs.google.com/forms',
    'forms.gle',
    'typeform.com',
    'jotform.com',
    'carrd.co',
    'firebaseapp.com',
    'web.app',
    'glitch.me',
    'bit.ly',
    'tinyurl.com',
    'ngrok-free',
    'trycloudflare',
    'pages-verify.example',
  ];

  var JOB_RECRUITMENT_REGEX =
    /(apply-now|job-offer|jobs|recruitment|recruit|vacancy|vacancies|hiring|shortlist|interview-pass|onboarding-fee|application-form|intern-slot|ngo-jobs|career|careers|work-abroad)/i;

  var SCAM_PATH_PATTERNS = [
    {
      pattern: /(pay-reg|agent-fee|processing-fee|reg-fee|clearance-fee|tuition-agent|onboarding-fee)/i,
      title: 'Upfront fee path detected',
      detail: 'The link path references a registration, agent, or clearance fee—a classic advance-fee internship or job scam.',
    },
    {
      pattern: /(verify-pin|enter-pin|momo-pin|pin-reset|otp-claim|unlock-wallet|kyc-urgent)/i,
      title: 'PIN / OTP credential harvesting lure',
      detail: 'Legitimate mobile money or student portals never ask you to type your Mobile Money PIN or SMS OTP into a web page.',
    },
    {
      pattern: /(claim-prize|claim-bonus|free-data|urgent-slot|winner-ug|cash-reward)/i,
      title: 'Fake prize or urgency trap',
      detail: 'Links promising instant cash, free data, or urgent bonus claims redirect students to credential stealers or fee traps.',
    },
  ];

  var TYPOSQUAT_PATTERNS = [
    {
      pattern: /(g00gle|goog1e|paypa1|g1thub|m1crosoft|arnazon)/i,
      title: 'Character-substitution look-alike domain',
      detail: 'Replaces letters with numbers (like "0" for "o" or "1" for "l") to trick eyes scanning quickly on mobile.',
    },
  ];

  var COMPANY_STOPWORDS = {
    www: 1, http: 1, https: 1, com: 1, org: 1, net: 1, co: 1, ug: 1, uganda: 1,
    ac: 1, go: 1, careers: 1, career: 1, jobs: 1, job: 1, recruitment: 1, recruit: 1,
    hiring: 1, apply: 1, now: 1, portal: 1, intern: 1, interns: 1, internship: 1,
    hr: 1, offer: 1, shortlist: 1, vacancy: 1, vacancies: 1, official: 1, verify: 1,
    login: 1, promo: 1, bonus: 1, momo: 1, app: 1, sites: 1, docs: 1, forms: 1,
    form: 1, blogspot: 1, wixsite: 1, netlify: 1, vercel: 1, pages: 1, dev: 1,
    web: 1, firebaseapp: 1, onrender: 1, github: 1, io: 1, freehost: 1, example: 1,
    top: 1, xyz: 1, click: 1, check: 1, claim: 1, '2025': 1, '2026': 1, '2027': 1,
  };

  function extractRegisteredDomain(hostname) {
    var parts = hostname.toLowerCase().split('.').filter(Boolean);
    if (parts.length <= 2) return parts.join('.');
    var lastTwo = parts.slice(-2).join('.');
    if (/^(ac|co|go|or|ne|sc)\.ug$/i.test(lastTwo) || /^(co|ac|org|gov)\.uk$/i.test(lastTwo)) {
      return parts.slice(-3).join('.');
    }
    return lastTwo;
  }

  function isIpLiteral(hostname) {
    return /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname) || /^\[[0-9a-f:]+\]$/i.test(hostname);
  }

  function isOfficialMatch(hostname, officialHost) {
    var h = hostname.toLowerCase();
    var target = officialHost.toLowerCase();
    if (h === target) return true;
    var strippedOfficial = target.replace(/^www\./, '');
    return h === strippedOfficial || h.endsWith('.' + strippedOfficial);
  }

  function extractCompanyHint(rawInput, explicitHint) {
    var cleanExplicit = String(explicitHint || '').trim();
    if (cleanExplicit) return cleanExplicit;
    var urlObj = null;
    try {
      var trimmed = String(rawInput || '').trim();
      if (!trimmed) return null;
      urlObj = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : 'https://' + trimmed);
    } catch (e) {
      return null;
    }

    var searchable = (urlObj.username + ' ' + urlObj.hostname + ' ' + urlObj.pathname).toLowerCase();
    for (var i = 0; i < OFFICIAL_SITE_REGISTRY.length; i++) {
      var entry = OFFICIAL_SITE_REGISTRY[i];
      if (isOfficialMatch(urlObj.hostname.toLowerCase(), entry.officialHost)) {
        return entry.organization;
      }
      for (var k = 0; k < entry.keywords.length; k++) {
        if (searchable.indexOf(entry.keywords[k]) !== -1) {
          return entry.organization;
        }
      }
    }

    var hostParts = urlObj.hostname.toLowerCase().split(/[.-]/).filter(function (t) {
      return t.length >= 3 && !COMPANY_STOPWORDS[t] && !/^\d+$/.test(t);
    });
    var pathParts = urlObj.pathname.toLowerCase().split(/[/_.-]/).filter(function (t) {
      return t.length >= 3 && !COMPANY_STOPWORDS[t] && !/^\d+$/.test(t);
    });
    var chosen = (hostParts.length > 0 ? hostParts : pathParts).slice(0, 3);
    if (chosen.length === 0) return null;
    return chosen
      .map(function (w) {
        return w.charAt(0).toUpperCase() + w.slice(1);
      })
      .join(' ');
  }

  function inspectUrl(rawInput, companyHint) {
    var inputUrl = String(rawInput || '').trim();
    var hasExplicitScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(inputUrl);
    var candidate = hasExplicitScheme ? inputUrl : 'https://' + inputUrl;

    var urlObj = null;
    try {
      urlObj = new URL(candidate);
    } catch (e) {
      urlObj = null;
    }

    if (!inputUrl || !urlObj || !urlObj.hostname || urlObj.hostname.indexOf('.') === -1) {
      return {
        inputUrl: inputUrl,
        normalizedUrl: inputUrl,
        valid: false,
        verdict: 'caution',
        verdictLabel: 'Invalid or incomplete link',
        proceedDecision: 'caution_verify',
        proceedMessage: 'Do not proceed until a complete valid http:// or https:// web address is entered.',
        headline: 'Enter a full web link to inspect',
        summary: 'Paste a link starting with http:// or https://.',
        detectedCompanyHint: companyHint ? String(companyHint).trim() : null,
        isHostedJobScamSignal: false,
        checks: [
          { id: 'tls', label: 'HTTPS Encryption Check', status: 'warn', detail: 'Complete URL required.' },
          { id: 'redirect', label: 'Hidden @ Redirect Check', status: 'warn', detail: 'Waiting for complete URL.' },
          { id: 'domain', label: 'Official Domain & Look-Alike Check', status: 'warn', detail: 'Waiting for complete URL.' },
          { id: 'scam_signals', label: 'Fee-Trap & Hosted Job Scan', status: 'warn', detail: 'Waiting for complete URL.' },
        ],
        flags: [],
        matchedOfficial: null,
        suggestedRealLink: 'https://careers.lakesidedesign.example/apply',
        anatomy: {
          tapped: { scheme: 'unknown', host: inputUrl || '(empty)', path: '' },
          real: { scheme: 'https://', host: 'careers.lakesidedesign.example', path: '/apply' },
        },
      };
    }

    var protocol = urlObj.protocol + '//';
    var hostname = urlObj.hostname.toLowerCase();
    var registeredDomain = extractRegisteredDomain(hostname);
    var pathname = (urlObj.pathname + urlObj.search) || '/';
    var username = decodeURIComponent(urlObj.username || '');
    var hasAtSignTrick = Boolean(urlObj.username || urlObj.password);
    var hasPunycode = hostname.split('.').some(function (l) {
      return l.indexOf('xn--') === 0;
    });
    var isIp = isIpLiteral(hostname);
    var isHttpOnly = urlObj.protocol === 'http:';
    var tld = hostname.split('.').pop() || '';
    var hostAndPath = (hostname + pathname).toLowerCase();
    var flags = [];

    if (hasAtSignTrick) {
      flags.push({
        id: 'at_sign_trick',
        title: 'Hidden "@" redirect / masking trick',
        detail: 'Everything before "@" (' + username + ') is ignored by browsers. Your browser actually connects to "' + hostname + '".',
        severity: 'high',
      });
    }

    if (hasPunycode) {
      flags.push({
        id: 'punycode',
        title: 'Internationalized look-alike domain (xn--)',
        detail: 'Uses Punycode characters that imitate normal letters to disguise a fake domain.',
        severity: 'high',
      });
    }

    if (isIp) {
      flags.push({
        id: 'ip_host',
        title: 'Raw numeric IP address instead of domain name',
        detail: 'Genuine universities, employers, and Mobile Money portals use named verified domains, not raw IP numbers.',
        severity: 'high',
      });
    }

    if (isHttpOnly) {
      flags.push({
        id: 'http_unencrypted',
        title: 'Unencrypted connection (http:// instead of https://)',
        detail: 'Missing HTTPS encryption. Never submit applications, files, or passwords over plain http://.',
        severity: 'high',
      });
    }

    if (SUSPICIOUS_TLDS[tld]) {
      flags.push({
        id: 'suspicious_tld',
        title: 'High-abuse top-level domain (.' + tld + ')',
        detail: 'Official Ugandan institutions use .ac.ug, .go.ug, .co.ug, or verified .com domains—not disposable .' + tld + ' domains.',
        severity: 'high',
      });
    }

    var matchedFreeMarker = null;
    for (var i = 0; i < FREE_HOSTING_MARKERS.length; i++) {
      if (hostAndPath.indexOf(FREE_HOSTING_MARKERS[i]) !== -1) {
        matchedFreeMarker = FREE_HOSTING_MARKERS[i];
        flags.push({
          id: 'free_host',
          title: 'Free/hosted third-party builder (' + matchedFreeMarker + ')',
          detail: 'Even over HTTPS, scammers use free app hosts, blogs, and form builders instead of an employer’s real corporate domain.',
          severity: 'high',
        });
        break;
      }
    }

    var isJobRecruitmentContext =
      JOB_RECRUITMENT_REGEX.test(hostAndPath) ||
      JOB_RECRUITMENT_REGEX.test(String(companyHint || ''));
    var isHostedJobScamSignal =
      Boolean(matchedFreeMarker || SUSPICIOUS_TLDS[tld]) && isJobRecruitmentContext;

    if (isHostedJobScamSignal) {
      flags.push({
        id: 'hosted_job_scam',
        title: 'Hosted fake job / recruitment scam pattern',
        detail: 'This job or recruitment link runs on "' + (matchedFreeMarker || '.' + tld) + '" rather than the specified company\'s verified official website. Always check the official site and contact HR directly.',
        severity: 'high',
      });
    }

    for (var j = 0; j < TYPOSQUAT_PATTERNS.length; j++) {
      if (TYPOSQUAT_PATTERNS[j].pattern.test(hostname)) {
        flags.push({
          id: 'typosquat',
          title: TYPOSQUAT_PATTERNS[j].title,
          detail: TYPOSQUAT_PATTERNS[j].detail,
          severity: 'high',
        });
      }
    }

    var fullInspectText = hostname + pathname;
    for (var k = 0; k < SCAM_PATH_PATTERNS.length; k++) {
      if (SCAM_PATH_PATTERNS[k].pattern.test(fullInspectText)) {
        flags.push({
          id: 'path_' + k,
          title: SCAM_PATH_PATTERNS[k].title,
          detail: SCAM_PATH_PATTERNS[k].detail,
          severity: 'high',
        });
      }
    }

    var searchable = (username + ' ' + hostname + ' ' + pathname + ' ' + String(companyHint || '')).toLowerCase();
    var exactOfficial = null;
    for (var m = 0; m < OFFICIAL_SITE_REGISTRY.length; m++) {
      if (isOfficialMatch(hostname, OFFICIAL_SITE_REGISTRY[m].officialHost)) {
        exactOfficial = OFFICIAL_SITE_REGISTRY[m];
        break;
      }
    }

    var suspectedImpersonated = exactOfficial;
    if (!suspectedImpersonated) {
      for (var n = 0; n < OFFICIAL_SITE_REGISTRY.length; n++) {
        var kws = OFFICIAL_SITE_REGISTRY[n].keywords;
        var matched = false;
        for (var q = 0; q < kws.length; q++) {
          if (searchable.indexOf(kws[q]) !== -1) {
            matched = true;
            break;
          }
        }
        if (matched) {
          suspectedImpersonated = OFFICIAL_SITE_REGISTRY[n];
          break;
        }
      }
    }

    if (suspectedImpersonated && !isOfficialMatch(hostname, suspectedImpersonated.officialHost)) {
      flags.push({
        id: 'brand_impersonation',
        title: 'Impersonates ' + suspectedImpersonated.organization,
        detail: 'Mentions "' + suspectedImpersonated.organization + '" but points to "' + hostname + '" instead of the real domain "' + suspectedImpersonated.officialHost + '".',
        severity: 'high',
      });
    }

    if (hostname.split('-').length >= 3 && !exactOfficial) {
      flags.push({
        id: 'hyphen_stuffing',
        title: 'Stacked brand words with hyphens',
        detail: 'Look-alike links string real organization words together with hyphens on an unrelated root domain.',
        severity: 'medium',
      });
    }

    var verdict = 'safe';
    if (flags.some(function (f) { return f.severity === 'high'; })) {
      verdict = 'danger';
    } else if (flags.length > 0) {
      verdict = 'caution';
    }

    var detectedCompanyHint = extractCompanyHint(inputUrl, companyHint);

    var realUrlString = suspectedImpersonated
      ? (isJobRecruitmentContext && suspectedImpersonated.careersUrl
          ? suspectedImpersonated.careersUrl
          : suspectedImpersonated.officialUrl)
      : 'https://' + registeredDomain + '/';
    var realParsed = new URL(realUrlString);

    var matchedOfficial = suspectedImpersonated
      ? {
          organization: suspectedImpersonated.organization,
          category: suspectedImpersonated.category,
          officialHost: suspectedImpersonated.officialHost,
          officialUrl: suspectedImpersonated.officialUrl,
          careersUrl: suspectedImpersonated.careersUrl,
          notes: suspectedImpersonated.notes,
          contacts: {
            phones: suspectedImpersonated.phones || [],
            emails: suspectedImpersonated.emails || [],
            careersUrl: suspectedImpersonated.careersUrl,
          },
        }
      : null;

    var verdictLabel = 'Safe to Proceed — Verified Pattern';
    var proceedDecision = 'safe_to_proceed';
    var proceedMessage = 'Safe to proceed — verified locally by TryFirst before any 3rd-party scripts or trackers loaded.';
    var headline = 'Safe to proceed: link matches encrypted HTTPS pattern';
    var summary = exactOfficial
      ? 'Pre-site security verification passed. This link resolves directly to ' + exactOfficial.organization + ' (' + exactOfficial.officialHost + ') over encrypted HTTPS.'
      : 'Pre-site security verification passed with no phishing indicators, domain spoofing, or fee traps detected.';

    if (verdict === 'danger') {
      verdictLabel = 'Not Safe — Blocked Before 3rd Parties Load';
      proceedDecision = 'do_not_proceed';
      proceedMessage = 'Not safe to proceed — TryFirst stopped this destination before any 3rd-party page or tracker could run.';
      headline = suspectedImpersonated
        ? 'Fake ' + suspectedImpersonated.organization + ' link flagged right away'
        : isHostedJobScamSignal && detectedCompanyHint
          ? 'Suspicious hosted ' + detectedCompanyHint + ' recruitment link flagged'
          : 'Suspicious phishing or scam link flagged right away';
      summary = suspectedImpersonated
        ? 'Do not proceed or apply via "' + hostname + '". Verify on the official ' + suspectedImpersonated.organization + ' domain (' + suspectedImpersonated.officialHost + ') or contact them directly.'
        : isHostedJobScamSignal
          ? 'This link uses "' + (matchedFreeMarker || hostname) + '" for a job/recruitment offer rather than an official company website.'
          : 'Detected ' + flags.length + ' high-risk phishing signal(s) in "' + hostname + '". Do not proceed before verifying the official source.';
    } else if (verdict === 'caution') {
      verdictLabel = 'Caution — Verify Domain Before Proceeding';
      proceedDecision = 'caution_verify';
      proceedMessage = 'Verify the registered root domain and official company contact details before continuing to this external site.';
      headline = 'Unusual domain structure spotted — double-check source';
      summary = 'Confirm who sent this link and verify the registered root domain matches the official organization before proceeding.';
    }

    var domainIssueIds = { punycode: 1, ip_host: 1, suspicious_tld: 1, free_host: 1, typosquat: 1, brand_impersonation: 1 };
    var hasDomainIssue = flags.some(function (f) { return Boolean(domainIssueIds[f.id]); });
    var hasPathTrap = flags.some(function (f) { return f.id.indexOf('path_') === 0 || f.id === 'hosted_job_scam'; });
    var hasHyphenIssue = flags.some(function (f) { return f.id === 'hyphen_stuffing'; });

    var checks = [
      {
        id: 'tls',
        label: 'HTTPS Encryption Check',
        status: isHttpOnly ? 'fail' : 'pass',
        detail: isHttpOnly
          ? 'Failed — uses unencrypted http:// instead of https://.'
          : 'Passed — uses encrypted https:// connection.',
      },
      {
        id: 'redirect',
        label: 'Hidden @ Redirect Check',
        status: hasAtSignTrick ? 'fail' : 'pass',
        detail: hasAtSignTrick
          ? 'Failed — "' + username + '@" hides the real host "' + hostname + '".'
          : 'Passed — no credential/host masking detected.',
      },
      {
        id: 'domain',
        label: 'Official Domain & Look-Alike Check',
        status: hasDomainIssue ? 'fail' : 'pass',
        detail: hasDomainIssue
          ? 'Failed — "' + hostname + '" shows domain spoofing or third-party host signals.'
          : exactOfficial
            ? 'Passed — matches verified ' + exactOfficial.organization + ' domain (' + exactOfficial.officialHost + ').'
            : 'Passed — clean domain structure on "' + registeredDomain + '".',
      },
      {
        id: 'scam_signals',
        label: 'Fee-Trap & Hosted Job Scan',
        status: hasPathTrap ? 'fail' : hasHyphenIssue ? 'warn' : 'pass',
        detail: isHostedJobScamSignal
          ? 'Failed — job/recruitment offer hosted on third-party builder or unverified host.'
          : hasPathTrap
            ? 'Failed — scam fee-trap, PIN, or urgent verification pattern detected in URL.'
            : hasHyphenIssue
              ? 'Caution — multi-hyphenated domain words spotted.'
              : 'Passed — no fee-trap, hosted job scam, or urgent scam markers found.',
      },
    ];

    return {
      inputUrl: inputUrl,
      normalizedUrl: urlObj.toString(),
      valid: true,
      verdict: verdict,
      verdictLabel: verdictLabel,
      proceedDecision: proceedDecision,
      proceedMessage: proceedMessage,
      headline: headline,
      summary: summary,
      detectedCompanyHint: detectedCompanyHint,
      isHostedJobScamSignal: isHostedJobScamSignal,
      checks: checks,
      flags: flags,
      matchedOfficial: matchedOfficial,
      suggestedRealLink: realUrlString,
      anatomy: {
        tapped: {
          scheme: protocol,
          host: hasAtSignTrick ? username + '@' + hostname : hostname,
          path: pathname,
        },
        real: {
          scheme: realParsed.protocol + '//',
          host: realParsed.hostname,
          path: suspectedImpersonated ? (realParsed.pathname + realParsed.search) || '/' : '/official-portal',
        },
      },
    };
  }

  root.TryFirstLinkGuard = {
    OFFICIAL_SITE_REGISTRY: OFFICIAL_SITE_REGISTRY,
    extractCompanyHint: extractCompanyHint,
    inspectUrl: inspectUrl,
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);

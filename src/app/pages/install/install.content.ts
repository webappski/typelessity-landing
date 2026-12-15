// The words of /install (L5). The facts under them are read from the code of the other side by e2e/install-facts.spec.ts:
// the headers, the retries and the HTTPS rule from the product, the policy lines from the portal that hands out the Install step.
// TY-INSTALL (founder 26.10): the config of the site comes first, the code after it. The code is the same for every site; the widget finds
// the config by the address of the page, and with no config for that address the API answers 404 (e2e/install-config-first.spec.ts reads it).

export const INSTALL = {
  kicker: 'Install',
  h1: 'Add Typelessity to your website',
  // seo-lead §2.3 opened with «paste two lines of HTML»; founder 26.10 moved the config in front of the code.
  capsule:
    'Start with your site’s config in the Webappski portal: set it up yourself in simple steps, and ask our team if you need a hand. Then paste the code from the portal’s Install step, and receive booking requests by email or straight into your booking system. You need access to your site’s HTML, an address that should receive the requests, and your site must use HTTPS.',

  configFirst: {
    h2: 'First: your site’s config (required)',
    lead: 'The widget works on your site only after your site’s config is set up and published in the Webappski portal. You set it up yourself; our team can help if you get stuck:',
    self: {
      h3: 'Yourself, in simple steps',
      b: 'Create a free account in the Webappski portal, choose Typelessity and go through the setup steps; the last step, Install, gives you the code.',
      cta: 'Get it free',
    },
    withUs: {
      h3: 'Need a hand setting up?',
      b: 'Write what your site is and how bookings work today. We reply by email, and if you’d rather talk it through, we can arrange a call.',
      cta: 'Ask our team',
    },
  },

  requirements: {
    h2: 'What you need',
    items: [
      'Your site’s config in the Webappski portal: a free account, set up by you; our team can help if you get stuck.',
      'Access to the HTML of your website, to paste the code from the Install step into a page.',
      'Where the requests should go: an email address, or the address of your own endpoint (REST).',
      'A website on HTTPS. Browsers allow the microphone only on a secure page, so on plain HTTP the voice input does not work.',
    ],
  },

  stepsH2: 'Three steps',
  steps: [
    {
      h: 'Account and site config — required',
      link: 'Create a free account in the Webappski portal',
      b: 'Then go step by step: Your business → Questions → Data & delivery → Messages → Review → Install. Or let your own AI write it: copy our instructions into ChatGPT or Claude with your API docs and paste the answer back.',
    },
    {
      h: 'Paste the code from the Install step',
      b: 'The Install step shows one block of HTML code for your site. Before you publish, you can try the widget as a customer.',
    },
    {
      h: 'Receive the requests',
      b: 'Each request arrives by email, or as JSON at your own endpoint (REST), shaped by the field mapping in your config.',
    },
  ] as readonly { h: string; b: string; link?: string }[],

  // TYL-INSTALL-EMBED-SECTION (Q1215-5, 2026-12-15): how to add booking to a site, in the word a site owner searches («embed»). The labels in quotation marks are the words of the Webappski portal:
  // e2e/install-embed-section.spec.ts reads them from the portal itself; where the button stands and what a visitor sees before the config is published are read from the product.
  // «two lines» only beside «config» (K1 of e2e/install-config-first.spec.ts); no host and no figure here (the code block below holds the host).
  embed: {
    h2: 'How do I embed booking on my website?',
    lead: 'Set up your site’s config in the Webappski portal and publish it; once your config is published, paste two lines of code into your site.',
    // the three <code> are in the template (the pipe of the name works on plain words, not on tags); the parts around them are the words
    parts: {
      intro: 'The code has two parts.',
      script: 'script type="module"',
      afterScript: 'loads the widget, and',
      element: 'typelessity-widget',
      afterElement: 'puts it on the page with one attribute,',
      attribute: 'api-url',
      outro: ', which is already filled in: there is nothing to edit. The code itself is in the block below.',
    },
    list: [
      'Press “Publish” in the portal. After it, the portal shows “Your embed code”.',
      'Pick “I’ll paste it” if you will add the code yourself, or “Someone else will” if another person does: the portal then gives you a message to copy and pass on.',
      'Put the code in once, where the site is the same on every page; the footer is the usual place.',
      'Open any page of your site once, then press “Check installation” in the portal.',
    ],
    button:
      'The button of the widget stands in the bottom-right corner of the browser window, on every page that carries the code; where you paste the code does not move it. If the code is on your site before your config is published, a visitor sees a window that says the form is temporarily unavailable, with a Retry button.',
    article: { href: '/blog/how-to-take-appointment-bookings-with-ai', label: 'Every screen of the portal, one by one' },
    demo: { href: '/demo', label: 'See the assistant at work in the demo' },
  },

  code: {
    h2: 'The code',
    note: 'Example. The Install step in your portal shows this code for your site. It works on your site only after your site’s config is published there: the widget finds the config by your site’s address.',
  },

  where: {
    h2: 'Where the requests go',
    email: {
      h3: 'By email',
      b: [
        'The email goes to the address you set. The subject is “New booking request from <your business name>”, and the body has one line per detail: the field’s label from your config and its value, for example Date: 2026-10-20.',
        'If your form has exactly one email field and the customer filled it in with a valid address, Reply goes straight to the customer. In any other case Reply does not reach the customer, so use the details in the body.',
        'The request is saved before it is sent. If the email cannot be sent, it is retried once a day, up to 5 attempts.',
      ],
    },
    rest: {
      h3: 'To your endpoint (REST)',
      b: [
        'The booking details go to your address as JSON: POST, or PUT if you set it. Only HTTPS addresses are used, and private network addresses are blocked.',
        'Every request carries the headers you set, plus Content-Type, X-Idempotency-Key and X-Request-ID. The X-Idempotency-Key is the same on every retry of one request, so your system can tell a repeat from a new booking.',
        'A 502, 503 or 504 answer, or a network error, is retried 3 times by default, with exponential backoff.',
        'An example body; the shape follows your field mapping:',
      ],
      example: `{ "service": "Balayage + haircut",
  "hair_length": "Long",
  "date": "2026-10-20",
  "time_window": "Morning",
  "stylist": "Anna K. · Colour · Tue 09:30",
  "name": "Kasia",
  "phone": "+48 500 100 200" }`,
    },
  },

  sees: {
    h2: 'What your customer sees',
    b: 'If your system accepted the request, the customer sees a confirmation with the ID your system returned. If it went by email, the customer sees “Request Received” and that you will contact them to confirm.',
  },

  csp: {
    h2: 'If your site sets a Content-Security-Policy',
    b: 'Allow these in the policy of your site. The addresses are the ones shown in the Install step.',
    permissions: 'And this header, so the browser lets the widget use the microphone:',
    permissionsValue: 'Permissions-Policy: microphone=(self)',
    why: 'Without img-src data: the consent checkmarks do not show.',
  },

  form: {
    kicker: 'Questions',
    h2: 'Questions before you start?',
    sub: 'Tell us what your site is and how bookings work today. We reply by email, and if you’d rather talk it through, we can arrange a call.',
  },

  cta: { title: 'Try it free on your website', primary: 'Get it free', secondary: 'See how it works' },
} as const;

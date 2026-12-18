const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LIMITS = {
  name: 80,
  email: 120,
  company: 120,
  enquiryType: 60,
  subject: 140,
  message: 3000
};

const ALLOWED_ENQUIRY_TYPES = new Set([
  'Website Development',
  'Web Application Development',
  'Mobile Application Development',
  'UI/UX Design',
  'Custom Software Development',
  'Digital Product Development',
  'Business Partnership',
  'General Enquiry',
  'Other'
]);

function clean(value, max) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function validatePayload(body) {
  const data = {
    name: clean(body.name, LIMITS.name),
    email: clean(body.email, LIMITS.email).toLowerCase(),
    company: clean(body.company, LIMITS.company),
    enquiryType: clean(body.enquiryType, LIMITS.enquiryType),
    subject: clean(body.subject, LIMITS.subject),
    message: String(body.message ?? '').replace(/[\u0000-\u001F\u007F]/g, (c) => (c === '\n' || c === '\t' ? c : ' ')).trim().slice(0, LIMITS.message),
    website: clean(body.website, 120), // honeypot
    formStartedAt: Number(body.formStartedAt || 0)
  };

  const errors = {};
  if (!data.name) errors.name = 'Please enter your full name.';
  else if (data.name.length < 2) errors.name = 'Please enter a full name.';

  if (!data.email) errors.email = 'Please enter your email address.';
  else if (!EMAIL_RE.test(data.email) || data.email.length > LIMITS.email) errors.email = 'Please enter a valid email address.';

  if (!data.enquiryType) errors.enquiryType = 'Please select an enquiry type.';
  else if (!ALLOWED_ENQUIRY_TYPES.has(data.enquiryType)) errors.enquiryType = 'Please select a valid enquiry type.';

  if (!data.subject) errors.subject = 'Please enter a subject.';
  else if (data.subject.length < 4) errors.subject = 'Please enter a clearer subject.';

  if (!data.message) errors.message = 'Please tell us a little about your enquiry.';
  else if (data.message.length < 20) errors.message = 'Please add a bit more detail so we can understand your enquiry (at least 20 characters).';

  if (data.company.length > LIMITS.company) errors.company = 'Company name is too long.';

  return { data, errors, ok: Object.keys(errors).length === 0 };
}

module.exports = { LIMITS, ALLOWED_ENQUIRY_TYPES, clean, escapeHtml, validatePayload };

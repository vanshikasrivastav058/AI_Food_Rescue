export type PageId =
  | 'home'
  | 'donate'
  | 'find-food'
  | 'organisations'
  | 'assistant'
  | 'impact'
  | 'about'
  | 'contact'
  | 'auth'
  | 'admin';

export const PAGE_ROUTES: Record<PageId, { label: string; hash: string }> = {
  home: { label: 'Home', hash: '#/' },
  donate: { label: 'Donate Food', hash: '#/donate' },
  'find-food': { label: 'Find Food', hash: '#/find-food' },
  organisations: { label: 'Nearby Organisations', hash: '#/organisations' },
  assistant: { label: 'AI Food Assistant', hash: '#/assistant' },
  impact: { label: 'Impact Dashboard', hash: '#/impact' },
  about: { label: 'About Us', hash: '#/about' },
  contact: { label: 'Contact Us', hash: '#/contact' },
  auth: { label: 'Login & Register', hash: '#/auth' },
  admin: { label: 'Admin Dashboard', hash: '#/admin' },
};

export function parseHashToPage(hash: string): PageId {
  const clean = hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  if (clean in PAGE_ROUTES) {
    return clean as PageId;
  }
  return 'home';
}

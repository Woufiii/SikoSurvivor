// Společný žebříček (Supabase). Když je url nebo key prázdné,
// žebříček se ukládá jen lokálně v prohlížeči.
// Publishable key je veřejný klíč, smí být v kódu stránky.
export const LEADERBOARD = {
  url: 'https://ptccuiwbxwrapkbhffgs.supabase.co',  // např. 'https://abcdefgh.supabase.co'
  key: 'sb_publishable_87i7CT8gxbpKUmAI6bH8aA_pyggSzvN',  // např. 'sb_publishable_...'
  table: 'scores'
};

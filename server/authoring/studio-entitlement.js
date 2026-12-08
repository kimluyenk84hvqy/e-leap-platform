function includesEmail(list, email) {
  return String(list || '').split(',').some(entry => entry.trim().toLowerCase() === email);
}

export function studioPermissions(user, env = process.env) {
  if (user?.role === 'admin') return ['studio:edit', 'content:publish'];
  if (user?.role !== 'teacher' || typeof user.email !== 'string') return [];
  const email = user.email.trim().toLowerCase();
  if (!email || !includesEmail(env.STUDIO_EDITOR_EMAILS, email)) return [];
  const permissions = ['studio:edit'];
  if (includesEmail(env.STUDIO_B2_PUBLISHER_EMAILS, email)) permissions.push('studio:publish:b2');
  // Course-agnostic publisher grant; the course itself is still gated by the
  // Course Profile registry and by an active class the teacher teaches.
  if (includesEmail(env.STUDIO_PUBLISHER_EMAILS, email)) permissions.push('studio:publish:all');
  // Advanced Skills / Skills Lab only (open libraries).
  if (includesEmail(env.STUDIO_SKILLS_PUBLISHER_EMAILS, email)) permissions.push('studio:publish:skills');
  return permissions;
}

import { IconButton } from './ui';
import { Sparkles } from '../ds/icons';
import { useRole } from '../lib/role';
import { useRouter } from '../lib/router';

/**
 * Small «مشاور هم‌مدرسه» button for the top bar of study, homework and grade screens.
 * The icon is the platform's own symbol (SF Symbols on iPhone, Material on Android, Fluent on Windows).
 * Only students see it.
 */
export function AdvisorTopButton() {
  const role = useRole();
  const { navigate } = useRouter();
  if (role !== 'student') return null;
  return <IconButton glass={false} icon={Sparkles} label="مشاور هم‌مدرسه" onClick={() => navigate('/advisor')} />;
}

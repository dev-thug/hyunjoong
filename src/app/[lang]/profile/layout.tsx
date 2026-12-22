import type { ReactNode } from 'react';
import PageShell from '@/components/layout/PageShell';

interface ProfileLayoutProps {
  readonly children: ReactNode;
}

/**
 * 프로필 레이아웃
 * 블로그/프로젝트와 일관된 스타일 적용
 */
export default function ProfileLayout({ children }: ProfileLayoutProps) {
  return <PageShell>{children}</PageShell>;
}

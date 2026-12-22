import type { ReactNode } from 'react';
import PageShell from '@/components/layout/PageShell';

interface BlogLayoutProps {
  readonly children: ReactNode;
}

/**
 * 블로그 레이아웃
 * prose 스타일 적용 및 공통 래퍼
 */
export default function BlogLayout({ children }: BlogLayoutProps) {
  return <PageShell background="bg-[#0a0a0b]">{children}</PageShell>;
}
